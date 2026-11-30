const fs = require('fs');
const path = require('path');
const Book = require('../models/Book');


async function lookupBookByExtractedText(title, author) {
    const cleanTitle = (title || '').trim();
    const cleanAuthor = (author || '').trim();
    if (!cleanTitle && !cleanAuthor) return null;

    const sanitizeTitle = (t) => (t || '').replace(/[^a-zA-Zа-яА-ЯёЁ0-9\s\.,!?:'"&()\/-]+/g, '').trim();
    const isNoiseEdition = (t) => /\b(summary|study guide|workbook|analysis|box set|boxed set|companion|trivia)\b/i.test(t || '');

    const scoreCandidate = (candTitle, candAuthors = []) => {
        let score = 0;
        const ct = (candTitle || '').toLowerCase();
        const qt = cleanTitle.toLowerCase();
        const qaLast = cleanAuthor.toLowerCase().split(/\s+/).pop();

        if (ct === qt) score += 30;
        else if (qt && ct.includes(qt)) score += 15;
        else if (qt && qt.includes(ct) && ct.length > 3) score += 10;

        if (qaLast && candAuthors.some(a => a.toLowerCase().includes(qaLast))) {
            score += 25;
        }
        if (isNoiseEdition(candTitle) && !isNoiseEdition(cleanTitle)) {
            score -= 50;
        }
        return score;
    };

    let bestMatch = null;
    let bestScore = -1;

    // Google Books API 
    try {
        const qParts = [];
        if (cleanTitle) qParts.push(`intitle:"${cleanTitle}"`);
        if (cleanAuthor) qParts.push(`inauthor:"${cleanAuthor}"`);
        const q = encodeURIComponent(qParts.join(' ') || `${cleanTitle} ${cleanAuthor}`);

        const gRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=10`);
        if (gRes.ok) {
            const gData = await gRes.json();
            for (const item of (gData.items || [])) {
                const info = item.volumeInfo || {};
                const isbn13 = info.industryIdentifiers?.find(i => i.type === 'ISBN_13')?.identifier;
                if (!isbn13) continue;

                const s = scoreCandidate(info.title, info.authors || []);
                if (s > bestScore && s >= 15) {
                    bestScore = s;
                    const d = info.publishedDate || '';
                    bestMatch = {
                        title: sanitizeTitle(info.title),
                        author: info.authors?.[0] || cleanAuthor,
                        isbn: isbn13,
                        publicationDate: d.length === 4 ? `${d}-01-01` : d.length === 7 ? `${d}-01` : d.slice(0, 10),
                        description: info.description || ''
                    };
                }
            }
        }
    } catch (_) {}

    // OpenLibrary 
    if (!bestMatch || bestScore < 40) {
        try {
            const params = new URLSearchParams({
                fields: 'title,author_name,isbn,first_publish_year',
                limit: '8'
            });
            if (cleanTitle) params.append('title', cleanTitle);
            if (cleanAuthor) params.append('author', cleanAuthor);

            const olRes = await fetch(`https://openlibrary.org/search.json?${params.toString()}`);
            if (olRes.ok) {
                const olData = await olRes.json();
                for (const doc of (olData.docs || [])) {
                    const isbn13 = (doc.isbn || []).find(i => /^\d{13}$/.test(i));
                    if (!isbn13) continue;

                    const s = scoreCandidate(doc.title, doc.author_name || []);
                    if (s > bestScore && s >= 15) {
                        bestScore = s;
                        bestMatch = {
                            title: sanitizeTitle(doc.title),
                            author: doc.author_name?.[0] || cleanAuthor,
                            isbn: isbn13,
                            publicationDate: doc.first_publish_year ? `${doc.first_publish_year}-01-01` : '',
                            description: bestMatch?.description || `Matched via OpenLibrary: "${doc.title}"`
                        };
                    }
                }
            }
        } catch (_) {}
    }

    return bestMatch || {
        title: sanitizeTitle(cleanTitle),
        author: cleanAuthor,
        isbn: '',
        publicationDate: '',
        description: ''
    };
}

async function getLiveGeminiModels(geminiKey) {
    const preferred = [
        'models/gemini-3.8-flash',
        'models/gemini-3.5-flash-lite',
        'models/gemini-3.5-flash',
        'models/gemini-2.5-flash'
    ];
    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey}`);
        const data = await res.json();
        if (res.ok && Array.isArray(data.models)) {
            const valid = data.models
                .filter(m =>
                    m.supportedGenerationMethods?.includes('generateContent') &&
                    /gemini/i.test(m.name) &&
                    !/embedding|tts|imagen|veo|robotics|computer-use|2\.0|2\.5-flash-lite|2\.5-flash$/i.test(m.name)
                )
                .map(m => m.name);

            valid.sort((a, b) => {
                const aFlash = /flash/i.test(a) ? 0 : 1;
                const bFlash = /flash/i.test(b) ? 0 : 1;
                if (aFlash !== bFlash) return aFlash - bFlash;
                return b.localeCompare(a, undefined, { numeric: true });
            });

            if (valid.length > 0) return [...new Set([...valid, ...preferred])].slice(0, 8);
        }
    } catch (_) {}
    return preferred;
}

async function getLiveGroqModels(groqKey, forVision = false) {
    try {
        const res = await fetch('https://api.groq.com/openai/v1/models', {
            headers: { 'Authorization': `Bearer ${groqKey}` }
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data.data)) {
            const ids = data.data
                .map(m => m.id)
                .filter(id => !/whisper|tts|guard|safeguard|orpheus/i.test(id));

            if (forVision) {
                return ids.filter(id => /vision|llama-4|scout|maverick|llava/i.test(id)).slice(0, 3);
            }
            ids.sort((a, b) => {
                const score = (id) => (/llama-3\.3|llama-3\.1|qwen|llama/i.test(id) ? 0 : 1);
                return score(a) - score(b);
            });
            return ids.slice(0, 4);
        }
    } catch (_) {}
    return forVision ? [] : ['llama-3.3-70b-versatile'];
}

async function callChatAI(systemPrompt, userPrompt) {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();
    const openAiKey = process.env.OPENAI_API_KEY?.trim();

    if (!geminiKey && !groqKey && !openAiKey) {
        const err = new Error('Text AI is not connected. Add GEMINI_API_KEY or GROQ_API_KEY to server .env.');
        err.status = 503;
        throw err;
    }

    const errors = [];

    //Google Gemini
    if (geminiKey) {
        const models = await getLiveGeminiModels(geminiKey);
        for (const modelName of models) {
            try {
                const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${geminiKey}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }]
                    })
                });
                const d = await r.json();
                const text = d.candidates?.[0]?.content?.parts?.[0]?.text;
                if (r.ok && text) return { source: `Google Gemini (${modelName.replace('models/', '')})`, text };
                errors.push(`Gemini(${modelName}): ${d.error?.message || r.status}`);
            } catch (e) {
                errors.push(`Gemini(${modelName}): ${e.cause?.message || e.message}`);
            }
        }
    }

    //Groq
    if (groqKey) {
        const models = await getLiveGroqModels(groqKey, false);
        for (const modelId of models) {
            try {
                const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${groqKey}` },
                    body: JSON.stringify({
                        model: modelId,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: userPrompt }
                        ],
                        max_tokens: 350
                    })
                });
                const d = await r.json();
                if (r.ok && d.choices?.[0]?.message?.content) {
                    return { source: `Groq AI (${modelId})`, text: d.choices[0].message.content };
                }
                errors.push(`Groq(${modelId}): ${d.error?.message || r.status}`);
            } catch (e) {
                errors.push(`Groq(${modelId}): ${e.cause?.message || e.message}`);
            }
        }
    }

    //OpenAI
    if (openAiKey) {
        try {
            const r = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${openAiKey}` },
                body: JSON.stringify({
                    model: 'gpt-4o-mini',
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                    ],
                    max_tokens: 350
                })
            });
            const d = await r.json();
            if (r.ok && d.choices?.[0]?.message?.content) {
                return { source: 'OpenAI (gpt-4o-mini)', text: d.choices[0].message.content };
            }
            errors.push(`OpenAI: ${d.error?.message || r.status}`);
        } catch (e) {
            errors.push(`OpenAI: ${e.cause?.message || e.message}`);
        }
    }

    const err = new Error(`AI request failed -> ${errors.join(' | ')}`);
    err.status = 502;
    throw err;
}

//Gemini Vision
const recognizeBookCover = async (req, res) => {
    try {
        const geminiKey = process.env.GEMINI_API_KEY?.trim();
        const groqKey = process.env.GROQ_API_KEY?.trim();
        const openAiKey = process.env.OPENAI_API_KEY?.trim();

        if (!geminiKey && !groqKey && !openAiKey) {
            return res.status(503).json({
                message: 'Cover AI is not connected. Add GEMINI_API_KEY or GROQ_API_KEY to server .env.'
            });
        }

        let { imageUrl, imageBase64 } = req.body;
        if (!imageUrl && !imageBase64) {
            return res.status(400).json({ message: 'Provide image URL or upload a cover file.' });
        }

        let uploadedCoverUrl = '';
        if (imageBase64) {
            const imgMatch = imageBase64.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
            if (imgMatch) {
                const ext = imgMatch[1] === 'jpeg' ? 'jpg' : imgMatch[1].replace('+xml', '');
                const imagesDir = path.join(__dirname, '..', 'static', 'images');
                if (!fs.existsSync(imagesDir)) fs.mkdirSync(imagesDir, { recursive: true });
                const fileName = `ai_cover_${Date.now()}.${ext}`;
                fs.writeFileSync(path.join(imagesDir, fileName), Buffer.from(imgMatch[2], 'base64'));
                uploadedCoverUrl = `/static/images/${fileName}`;
            }
        }

        if (!imageBase64 && imageUrl && geminiKey) {
            try {
                const imgRes = await fetch(imageUrl);
                if (imgRes.ok) {
                    const mime = imgRes.headers.get('content-type') || 'image/jpeg';
                    const b64 = Buffer.from(await imgRes.arrayBuffer()).toString('base64');
                    imageBase64 = `data:${mime};base64,${b64}`;
                }
            } catch (_) {}
        }

        let detectedTitle = '';
        let detectedAuthor = '';
        let source = '';
        const errors = [];

        const parseVisionJson = (raw) => {
            try {
                const m = raw.match(/\{[\s\S]*\}/);
                const parsed = JSON.parse(m ? m[0] : raw);
                return { title: parsed.title || '', author: parsed.author || '' };
            } catch (_) {
                return { title: raw.slice(0, 80), author: '' };
            }
        };

        if (geminiKey && !source && imageBase64) {
            const match = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
            if (match) {
                const models = await getLiveGeminiModels(geminiKey);
                for (const modelName of models) {
                    try {
                        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${geminiKey}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                contents: [{
                                    parts: [
                                        { text: 'Read this book cover image. Reply strictly in JSON: {"title": "...", "author": "..."}' },
                                        { inline_data: { mime_type: match[1], data: match[2] } }
                                    ]
                                }]
                            })
                        });
                        const d = await r.json();
                        const text = d.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (r.ok && text) {
                            const p = parseVisionJson(text);
                            detectedTitle = p.title;
                            detectedAuthor = p.author;
                            source = `Google Gemini Vision (${modelName.replace('models/', '')})`;
                            break;
                        }
                        errors.push(`Gemini(${modelName}): ${d.error?.message || r.status}`);
                    } catch (e) {
                        errors.push(`Gemini(${modelName}): ${e.cause?.message || e.message}`);
                    }
                }
            }
        }

        if (groqKey && !source) {
            const visionModels = await getLiveGroqModels(groqKey, true);
            for (const modelId of visionModels) {
                try {
                    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${groqKey}` },
                        body: JSON.stringify({
                            model: modelId,
                            messages: [{
                                role: 'user',
                                content: [
                                    { type: 'text', text: 'Read this book cover image. Reply strictly in JSON: {"title": "...", "author": "..."}' },
                                    { type: 'image_url', image_url: { url: imageBase64 || imageUrl } }
                                ]
                            }],
                            max_tokens: 150
                        })
                    });
                    const d = await r.json();
                    if (r.ok && d.choices?.[0]?.message?.content) {
                        const p = parseVisionJson(d.choices[0].message.content);
                        detectedTitle = p.title;
                        detectedAuthor = p.author;
                        source = `Groq Vision (${modelId})`;
                        break;
                    }
                    errors.push(`Groq(${modelId}): ${d.error?.message || r.status}`);
                } catch (e) {
                    errors.push(`Groq(${modelId}): ${e.cause?.message || e.message}`);
                }
            }
        }

        if (openAiKey && !source) {
            try {
                const r = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${openAiKey}` },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        messages: [{
                            role: 'user',
                            content: [
                                { type: 'text', text: 'Read this book cover image. Reply strictly in JSON: {"title": "...", "author": "..."}' },
                                { type: 'image_url', image_url: { url: imageBase64 || imageUrl } }
                            ]
                        }],
                        max_tokens: 150
                    })
                });
                const d = await r.json();
                if (r.ok && d.choices?.[0]?.message?.content) {
                    const p = parseVisionJson(d.choices[0].message.content);
                    detectedTitle = p.title;
                    detectedAuthor = p.author;
                    source = 'OpenAI Vision';
                } else {
                    errors.push(`OpenAI: ${d.error?.message || r.status}`);
                }
            } catch (e) {
                errors.push(`OpenAI: ${e.cause?.message || e.message}`);
            }
        }

        if (!source) {
            return res.status(502).json({ message: `Cover AI failed -> ${errors.join(' | ')}` });
        }

        const bookMeta = await lookupBookByExtractedText(detectedTitle, detectedAuthor);

        res.json({
            source,
            uploadedCoverUrl,
            detectedTitle: bookMeta?.title || detectedTitle,
            detectedAuthor: bookMeta?.author || detectedAuthor,
            detectedIsbn: bookMeta?.isbn || '',
            detectedDate: bookMeta?.publicationDate || '',
            detectedGenre: bookMeta?.genre || '',
            rawText: bookMeta?.description || ''
        });
    } catch (error) {
        res.status(500).json({ message: 'Cover AI error: ' + error.message });
    }
};

const recommendBooks = async (req, res) => {
    try {
        const { preferences, favoriteGenre } = req.body;
        const allBooks = await Book.find().populate('author', 'name');
        const catalogSummary = allBooks
            .map(b => `"${b.title}" by ${b.author?.name || 'Unknown'} (${b.genre}, $${b.price})`)
            .join('; ');

        const aiReply = await callChatAI(
            'You are a literary consultant for an online bookstore. Recommend only books from the provided catalog using their exact titles.',
            `Catalog: ${catalogSummary}. User preferences: "${preferences || 'none'}", genre: "${favoriteGenre || 'Any'}". Recommend matching titles in 2-3 sentences.`
        );

        const matched = allBooks.filter(b =>
            aiReply.text.toLowerCase().includes(b.title.toLowerCase())
        );

        res.json({ source: aiReply.source, advice: aiReply.text, books: matched });
    } catch (error) {
        res.status(error.status || 500).json({ message: error.message });
    }
};

const analyzeReview = async (req, res) => {
    try {
        const { reviewText } = req.body;
        if (!reviewText || !reviewText.trim()) {
            return res.status(400).json({ message: 'Review text is required.' });
        }

        const aiReply = await callChatAI(
            'Analyze the sentiment (Positive, Neutral, or Negative), score from 1 to 10, and 1-sentence summary. Reply strictly in JSON: {"sentiment": "...", "score": 8, "summary": "..."}.',
            reviewText
        );

        try {
            const jsonMatch = aiReply.text.match(/\{[\s\S]*\}/);
            const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : aiReply.text);
            return res.json({
                source: aiReply.source,
                sentiment: parsed.sentiment,
                score: parsed.score,
                summary: parsed.summary
            });
        } catch (_) {
            return res.json({ source: aiReply.source, analysis: aiReply.text });
        }
    } catch (error) {
        res.status(error.status || 500).json({ message: error.message });
    }
};

module.exports = { recognizeBookCover, recommendBooks, analyzeReview };