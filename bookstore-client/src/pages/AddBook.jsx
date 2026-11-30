import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import './Auth.css';

export default function AddBook() {
    const { user } = useContext(AuthContext);
    const { showNotification } = useContext(CartContext);
    const navigate = useNavigate();

    const [bookData, setBookData] = useState({
        isbn: '',
        title: '',
        authorName: '',
        authorCountry: 'Unknown',
        publicationDate: '2020-01-01',
        genre: 'Classic',
        price: '19.99',
        stock: 10,
        cover: '',
        description: ''
    });

    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [uploadProgress, setUploadProgress] = useState(0);
    const [previewSrc, setPreviewSrc] = useState('');

    const parsePublishDate = (rawDate) => {
        if (!rawDate) return '2018-01-01';
        if (/^\d{4}$/.test(rawDate)) return `${rawDate}-01-01`;
        if (/^\d{4}-\d{2}$/.test(rawDate)) return `${rawDate}-01`;
        if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) return rawDate.slice(0, 10);
        const parsed = new Date(rawDate);
        if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
        return '2018-01-01';
    };

    // 1. Поиск по ISBN: сначала Google Books, при неудаче — OpenLibrary API
    const fetchBookByISBN = async () => {
        setErrorMsg('');
        setStatusMsg('Searching by ISBN...');
        const cleanIsbn = bookData.isbn.replace(/[^0-9Xx]/g, '').toUpperCase();

        if (cleanIsbn.length !== 13 && cleanIsbn.length !== 10) {
            setStatusMsg('');
            setErrorMsg('ISBN must contain 10 or 13 characters (e.g. 9780316310314).');
            return;
        }

        try {
            // Пробуем Google Books API
            const gRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${cleanIsbn}`);
            if (gRes.ok) {
                const gData = await gRes.json();
                if (gData.totalItems > 0 && gData.items && gData.items[0]) {
                    const info = gData.items[0].volumeInfo;
                    const isbn13Obj = info.industryIdentifiers?.find(i => i.type === 'ISBN_13');
                    const finalIsbn = isbn13Obj ? isbn13Obj.identifier : (cleanIsbn.length === 13 ? cleanIsbn : bookData.isbn);
                    const rawAuthor = info.authors ? info.authors[0] : 'Unknown Author';
                    const cleanTitle = (info.title || '').replace(/[^a-zA-Z0-9\s\.,!?:-]/g, '');
                    const coverUrl = (info.imageLinks?.thumbnail || '').replace('http://', 'https://');

                    setBookData(prev => ({
                        ...prev,
                        isbn: finalIsbn,
                        title: cleanTitle,
                        authorName: rawAuthor,
                        publicationDate: parsePublishDate(info.publishedDate),
                        cover: coverUrl,
                        description: info.description || 'No description provided.'
                    }));
                    if (coverUrl) setPreviewSrc(coverUrl);
                    setStatusMsg('Book data loaded via Google Books API.');
                    return;
                }
            }

            // Резервный запрос в OpenLibrary API (если Google Books не нашёл или ограничил запросы)
            const olRes = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${cleanIsbn}&format=json&jscmd=data`);
            if (olRes.ok) {
                const olData = await olRes.json();
                const entry = olData[`ISBN:${cleanIsbn}`];
                if (entry) {
                    const cleanTitle = (entry.title || '').replace(/[^a-zA-Z0-9\s\.,!?:-]/g, '');
                    const rawAuthor = entry.authors && entry.authors[0] ? entry.authors[0].name : 'Unknown Author';
                    const isbn13 = entry.identifiers?.isbn_13?.[0] || (cleanIsbn.length === 13 ? cleanIsbn : '');
                    const coverUrl = entry.cover?.large || entry.cover?.medium || '';

                    setBookData(prev => ({
                        ...prev,
                        isbn: isbn13 || prev.isbn,
                        title: cleanTitle,
                        authorName: rawAuthor,
                        publicationDate: parsePublishDate(entry.publish_date),
                        cover: coverUrl,
                        description: entry.notes || entry.subtitle || 'Loaded from OpenLibrary archive.'
                    }));
                    if (coverUrl) setPreviewSrc(coverUrl);
                    setStatusMsg('Book data loaded via OpenLibrary API.');
                    return;
                }
            }

            setStatusMsg('');
            setErrorMsg(`Book with ISBN ${cleanIsbn} was not found in Google Books or OpenLibrary.`);
        } catch (err) {
            setStatusMsg('');
            setErrorMsg('Failed to fetch ISBN data: ' + err.message);
        }
    };

    // 2. Google Vision AI по URL
    const handleVisionRecognize = async () => {
        setErrorMsg('');
        if (!bookData.cover.trim()) {
            setErrorMsg('Enter a Cover Image URL first, or upload an image file below.');
            return;
        }

        setStatusMsg('Analyzing cover URL via Google Vision AI...');
        try {
            const res = await fetch('http://localhost:5000/api/ai/vision-cover', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageUrl: bookData.cover })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message);

            setPreviewSrc(bookData.cover);
            setBookData(prev => ({
                ...prev,
                title: data.detectedTitle || prev.title,
                authorName: data.detectedAuthor || prev.authorName,
                genre: data.detectedGenre || prev.genre,
                description: data.rawText ? `${data.rawText}` : prev.description
            }));
            setStatusMsg(`Recognized via ${data.source}`);
        } catch (err) {
            setStatusMsg('');
            setErrorMsg('Vision AI Error: ' + err.message);
        }
    };

    // 3. Загрузка локального файла картинки через XMLHttpRequest с отслеживанием прогресса
    const handleFileUploadForVision = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setErrorMsg('');
        const reader = new FileReader();
        reader.onloadend = () => {
            setPreviewSrc(reader.result);
            setStatusMsg('Uploading and scanning cover via Google Vision AI (XHR)...');
            setUploadProgress(0);

            const xhr = new XMLHttpRequest();
            xhr.open('POST', 'http://localhost:5000/api/ai/vision-cover', true);
            xhr.setRequestHeader('Content-Type', 'application/json');

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const percent = Math.round((event.loaded / event.total) * 100);
                    setUploadProgress(percent);
                }
            };

            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    const data = JSON.parse(xhr.responseText);
                    setBookData(prev => ({
                        ...prev,
                        title: data.detectedTitle || prev.title,
                        authorName: data.detectedAuthor || prev.authorName,
                        genre: data.detectedGenre || prev.genre,
                        description: data.rawText || prev.description
                    }));
                    setStatusMsg(`Cover analyzed via ${data.source}`);
                    setUploadProgress(100);
                } else {
                    let msg = `Server returned status ${xhr.status}`;
                    try {
                        msg = JSON.parse(xhr.responseText).message || msg;
                    } catch (_) {}
                    setStatusMsg('');
                    setErrorMsg('Vision AI upload failed: ' + msg);
                }
            };

            xhr.onerror = () => {
                setStatusMsg('');
                setErrorMsg('XHR network error during upload');
            };

            xhr.send(JSON.stringify({ imageBase64: reader.result, fileName: file.name }));
        };
        reader.readAsDataURL(file);
    };

    // 4. Сохранение книги на сервер
    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');

        if (!/^\d{13}$/.test(bookData.isbn.trim())) {
            setErrorMsg('Client Validation: ISBN must be exactly 13 digits.');
            return;
        }
        if (!/^[a-zA-Z0-9\s\.,!?:-]+$/.test(bookData.title.trim())) {
            setErrorMsg('Client Validation: Title can only contain English letters, numbers, spaces and basic punctuation.');
            return;
        }
        if (Number(bookData.price) < 0) {
            setErrorMsg('Client Validation: Price cannot be negative.');
            return;
        }

        try {
            const res = await fetch('http://localhost:5000/api/books', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': user ? user.id : ''
                },
                body: JSON.stringify({
                    ...bookData,
                    price: Number(bookData.price),
                    stock: Number(bookData.stock)
                })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Server validation failed');

            showNotification('New book added to catalog!');
            navigate('/');
        } catch (err) {
            setErrorMsg(err.message);
        }
    };

    if (!user || (user.role !== 'admin' && user.role !== 'manager')) {
        return (
            <div className="auth_container">
                <h2>Access Denied</h2>
                <p style={{ textAlign: 'center' }}>Only managers and admins can add books.</p>
            </div>
        );
    }

    return (
        <div className="auth_container" style={{ maxWidth: '620px' }}>
            <h2>Add New Book</h2>
            {errorMsg && <div className="auth_error">{errorMsg}</div>}
            {statusMsg && <div style={{ color: '#c9a86a', marginBottom: '12px', textAlign: 'center' }}>{statusMsg}</div>}

            {previewSrc && (
                <div style={{ textAlign: 'center', marginBottom: '15px' }}>
                    <img src={previewSrc} alt="Cover preview" style={{ maxHeight: '160px', borderRadius: '6px', border: '1px solid var(--border-soft)' }} />
                </div>
            )}

            <form onSubmit={handleSubmit} className="auth_form">
                <label>ISBN (13 digits, e.g. 9780316310314):</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                        type="text"
                        style={{ flexGrow: 1 }}
                        placeholder="9780316310314"
                        value={bookData.isbn}
                        onChange={e => setBookData({ ...bookData, isbn: e.target.value })}
                        required
                    />
                    <button type="button" onClick={fetchBookByISBN} className="button_class">
                        Search ISBN
                    </button>
                </div>

                <label>Cover Image URL or Google Vision AI Scan:</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                        type="text"
                        style={{ flexGrow: 1 }}
                        placeholder="https://... or leave empty for default"
                        value={bookData.cover}
                        onChange={e => {
                            setBookData({ ...bookData, cover: e.target.value });
                            setPreviewSrc(e.target.value);
                        }}
                    />
                    <button type="button" onClick={handleVisionRecognize} className="button_class">
                        Scan URL (Vision AI)
                    </button>
                </div>

                <div style={{ fontSize: '12px', color: '#d4c4c4' }}>
                    Or upload cover image for Google Vision AI (XHR): &nbsp;
                    <input type="file" accept="image/*" onChange={handleFileUploadForVision} />
                    {uploadProgress > 0 && (
                        <div className="progress_bar_wrap">
                            <div className="progress_bar_fill" style={{ width: `${uploadProgress}%` }}>
                                {uploadProgress}%
                            </div>
                        </div>
                    )}
                </div>

                <label>Title:</label>
                <input
                    type="text"
                    value={bookData.title}
                    onChange={e => setBookData({ ...bookData, title: e.target.value })}
                    required
                />

                <label>Author Name:</label>
                <input
                    type="text"
                    value={bookData.authorName}
                    onChange={e => setBookData({ ...bookData, authorName: e.target.value })}
                    required
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label>Genre:</label>
                        <select value={bookData.genre} onChange={e => setBookData({ ...bookData, genre: e.target.value })}>
                            <option value="Classic">Classic</option>
                            <option value="Fantasy">Fantasy</option>
                            <option value="Romantic">Romantic</option>
                            <option value="Sci-Fi">Sci-Fi</option>
                            <option value="Detective">Detective</option>
                            <option value="Programming">Programming</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label>Publication Date:</label>
                        <input
                            type="date"
                            value={bookData.publicationDate}
                            onChange={e => setBookData({ ...bookData, publicationDate: e.target.value })}
                            required
                        />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label>Price ($):</label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={bookData.price}
                            onChange={e => setBookData({ ...bookData, price: e.target.value })}
                            required
                        />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label>Stock (pcs):</label>
                        <input
                            type="number"
                            min="0"
                            value={bookData.stock}
                            onChange={e => setBookData({ ...bookData, stock: e.target.value })}
                            required
                        />
                    </div>
                </div>

                <label>Description:</label>
                <textarea
                    rows="3"
                    value={bookData.description}
                    onChange={e => setBookData({ ...bookData, description: e.target.value })}
                />

                <button type="submit" className="button_class" style={{ marginTop: '10px' }}>
                    Save Book to Catalog
                </button>
            </form>
        </div>
    );
}