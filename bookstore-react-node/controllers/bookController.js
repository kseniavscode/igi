const fs = require('fs');
const path = require('path');
const Book = require('../models/Book');
const Author = require('../models/Author');

async function fetchAndSaveRealRating(book) {
    if (!book || (book.rating && book.rating > 0)) return book;
    try {
        let rating = 0;
        let ratingsCount = 0;

        // 1. OpenLibrary по названию (реальный рейтинг читателей)
        const olRes = await fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(book.title)}&fields=ratings_average,ratings_count&limit=5`);
        if (olRes.ok) {
            const olData = await olRes.json();
            const doc = olData.docs?.find(d => d.ratings_average);
            if (doc) {
                rating = Number(doc.ratings_average.toFixed(1));
                ratingsCount = doc.ratings_count || 1;
            }
        }

        // 2. Google Books API как резерв
        if (!rating) {
            const gRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(book.title)}&maxResults=3`);
            if (gRes.ok) {
                const gData = await gRes.json();
                const item = gData.items?.find(i => i.volumeInfo?.averageRating);
                if (item) {
                    rating = Number(item.volumeInfo.averageRating);
                    ratingsCount = item.volumeInfo.ratingsCount || 1;
                }
            }
        }

        if (rating > 0) {
            book.rating = rating;
            book.ratingsCount = ratingsCount;
            await book.save();
        }
    } catch (_) {}
    return book;
}

const getOrCreateAuthor = async (authorName, authorCountry, authorBio, authorBirthDate) => {
    let author = await Author.findOne({
        name: { $regex: new RegExp('^' + authorName.trim() + '$', 'i') }
    });
    if (!author) {
        author = await Author.create({
            name: authorName.trim(),
            country: authorCountry || 'Unknown',
            biography: authorBio || '',
            birthDate: authorBirthDate || undefined
        });
    }
    return author._id;
};

const getAllBooks = async (req, res) => {
    try {
        const { search, sort, genre } = req.query;
        let query = {};

        if (search) {
            const foundAuthors = await Author.find({ name: { $regex: search, $options: 'i' } });
            const authorIds = foundAuthors.map(a => a._id);
            query.$or = [
                { title: { $regex: search, $options: 'i' } },
                { genre: { $regex: search, $options: 'i' } },
                { author: { $in: authorIds } }
            ];
        }

        if (genre && genre !== 'All') {
            query.genre = genre;
        }

        let sortOptions = { createdAt: -1 };
        if (sort === 'title_asc') sortOptions = { title: 1 };
        else if (sort === 'title_desc') sortOptions = { title: -1 };
        else if (sort === 'price_asc') sortOptions = { price: 1 };
        else if (sort === 'price_desc') sortOptions = { price: -1 };

        const books = await Book.find(query).sort(sortOptions).populate('author');

        // Автоматически подгружаем реальные рейтинги из OpenLibrary/Google Books для книг без рейтинга
        await Promise.all(books.filter(b => !b.rating || b.rating === 0).map(b => fetchAndSaveRealRating(b)));

        res.status(200).json(books);
    } catch (e) {
        res.status(400).json({ message: e.message });
    }
};

const getBookById = async (req, res) => {
    try {
        const book = await Book.findById(req.params.id).populate('author');
        if (!book) return res.status(404).json({ message: 'Book not found' });
        await fetchAndSaveRealRating(book);
        res.status(200).json(book);
    } catch (e) {
        res.status(404).json({ message: e.message });
    }
};

const createBook = async (req, res) => {
    try {
        const { authorName, authorCountry, authorBio, authorBirthDate, ...bookData } = req.body;
        let authorId = bookData.author;
        if (!authorId && authorName) {
            authorId = await getOrCreateAuthor(authorName, authorCountry, authorBio, authorBirthDate);
        }
        const book = await Book.create({ ...bookData, author: authorId });
        const populated = await Book.findById(book._id).populate('author');
        await fetchAndSaveRealRating(populated);
        res.status(201).json(populated);
    } catch (e) {
        res.status(400).json({ message: e.message });
    }
};

const updateBook = async (req, res) => {
    try {
        const { authorName, authorCountry, authorBio, authorBirthDate, ...bookData } = req.body;
        let authorId = bookData.author;
        if (!authorId && authorName) {
            authorId = await getOrCreateAuthor(authorName, authorCountry, authorBio, authorBirthDate);
            bookData.author = authorId;
        }
        const updatedBook = await Book.findByIdAndUpdate(
            req.params.id,
            bookData,
            { new: true, runValidators: true }
        ).populate('author');

        if (!updatedBook) return res.status(404).json({ message: 'Book not found' });
        res.status(200).json(updatedBook);
    } catch (e) {
        res.status(400).json({ message: e.message });
    }
};

const deleteBook = async (req, res) => {
    try {
        const book = await Book.findByIdAndDelete(req.params.id);
        if (!book) return res.status(404).json({ message: 'Book not found' });
        res.status(200).json({ message: 'Book deleted successfully' });
    } catch (e) {
        res.status(404).json({ message: e.message });
    }
};

const uploadCoverImage = async (req, res) => {
    try {
        const { imageBase64, fileName } = req.body;
        if (!imageBase64) return res.status(400).json({ message: 'Image data is required' });

        const matches = imageBase64.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (!matches) return res.status(400).json({ message: 'Invalid image format' });

        const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1].replace('+xml', '');
        const buffer = Buffer.from(matches[2], 'base64');
        const safeName = (fileName || 'cover').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
        const finalName = `${safeName}_${Date.now()}.${ext}`;

        const imagesDir = path.join(__dirname, '..', 'static', 'images');
        if (!fs.existsSync(imagesDir)) fs.mkdirSync(imagesDir, { recursive: true });

        fs.writeFileSync(path.join(imagesDir, finalName), buffer);
        res.status(201).json({ coverUrl: `/static/images/${finalName}` });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getBookPreview = async (req, res) => {
    try {
        const book = await Book.findById(req.params.id).populate('author', 'name');
        if (!book) return res.status(404).json({ message: 'Book not found' });

        let snippet = '';
        let realDescription = '';
        let previewLink = '';
        let coverImage = book.cover || '';
        const excerptsList = [];

        // 1. Запрашиваем реальный отрывок, описание и ссылку на сканы из Google Books
        try {
            let gRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${book.isbn}`);
            let gData = gRes.ok ? await gRes.json() : null;
            if (!gData?.items?.length) {
                gRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(book.title)}&maxResults=1`);
                gData = gRes.ok ? await gRes.json() : null;
            }
            const item = gData?.items?.[0];
            if (item) {
                snippet = (item.searchInfo?.textSnippet || '').replace(/<[^>]+>/g, '');
                realDescription = item.volumeInfo?.description || '';
                previewLink = item.volumeInfo?.previewLink || item.accessInfo?.webReaderLink || '';
                if (!coverImage || coverImage.includes('default_cover')) {
                    coverImage = (item.volumeInfo?.imageLinks?.thumbnail || '').replace('http://', 'https://');
                }
            }
        } catch (_) {}

        // 2. Запрашиваем реальные отрывки (excerpts) и первое предложение из OpenLibrary
        try {
            const olRes = await fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(book.title)}&fields=key,first_sentence,ia&limit=1`);
            if (olRes.ok) {
                const olData = await olRes.json();
                const doc = olData.docs?.[0];
                if (doc?.first_sentence?.length) {
                    excerptsList.push(`Opening line: "${doc.first_sentence[0]}"`);
                }
                if (!previewLink && doc?.ia?.[0]) {
                    previewLink = `https://archive.org/details/${doc.ia[0]}`;
                }
                if (doc?.key) {
                    const workRes = await fetch(`https://openlibrary.org${doc.key}.json`);
                    if (workRes.ok) {
                        const workData = await workRes.json();
                        if (Array.isArray(workData.excerpts)) {
                            workData.excerpts.forEach(ex => {
                                if (ex.excerpt) excerptsList.push(ex.excerpt);
                            });
                        }
                        if (!realDescription && workData.description) {
                            realDescription = typeof workData.description === 'string'
                                ? workData.description
                                : workData.description.value || '';
                        }
                    }
                }
            }
        } catch (_) {}

        // 3. Project Gutenberg (для классики отдаёт реальные первые главы текста)
        try {
            const gutRes = await fetch(`https://gutendex.com/books?search=${encodeURIComponent(book.title)}`);
            if (gutRes.ok) {
                const gutData = await gutRes.json();
                const firstBook = gutData.results?.[0];
                const txtUrl = firstBook?.formats?.['text/plain; charset=utf-8'] || firstBook?.formats?.['text/plain; charset=us-ascii'];
                if (txtUrl) {
                    const txtRes = await fetch(txtUrl);
                    if (txtRes.ok) {
                        const rawTxt = await txtRes.text();
                        const startIdx = rawTxt.indexOf('*** START OF');
                        const cleanBody = (startIdx > -1 ? rawTxt.slice(startIdx + 120, startIdx + 4500) : rawTxt.slice(500, 4500)).trim();
                        if (cleanBody.length > 200) excerptsList.push(cleanBody);
                    }
                }
            }
        } catch (_) {}
        // Собираем реальные страницы из найденных отрывков и предложений описания
        const combinedText = [snippet, ...excerptsList, realDescription || book.description]
            .filter(Boolean)
            .join('\n\n');

        const sentences = combinedText.match(/[^.!?]+[.!?]+/g) || [combinedText];
        const pages = [];
        const chunkSize = 2;
        for (let i = 0; i < sentences.length; i += chunkSize) {
            pages.push({
                page: pages.length + 1,
                text: sentences.slice(i, i + chunkSize).join(' ').trim()
            });
        }

        if (pages.length === 0) {
            pages.push({ page: 1, text: book.description || 'Preview excerpt is not available for this edition.' });
        }

        const fullPreview = {
            bookId: book._id,
            title: book.title,
            author: book.author?.name || 'Unknown',
            coverImage,
            previewLink,
            totalPages: pages.length,
            pages
        };

        const payload = JSON.stringify(fullPreview);
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Length', Buffer.byteLength(payload));
        res.status(200).send(payload);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getAllBooks,
    getBookById,
    createBook,
    updateBook,
    deleteBook,
    uploadCoverImage,
    getBookPreview
};