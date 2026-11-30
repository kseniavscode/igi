const Book = require('../models/Book');

async function lookupBookByExtractedText(queryText) {
    if (!queryText || !queryText.trim()) return null;
    const cleanQ = encodeURIComponent(queryText.replace(/\s+/g, ' ').trim().slice(0, 80));

    try {
        const olRes = await fetch(`https://openlibrary.org/search.json?q=${cleanQ}&limit=1`);
        if (olRes.ok) {
            const olData = await olRes.json();
            const doc = olData.docs?.[0];
            if (doc) {
                const isbn13 = (doc.isbn || []).find(i => /^\d{13}$/.test(i)) || '';
                return {
                    title: (doc.title || '').replace(/[^a-zA-Zа-яА-ЯёЁ0-9\s\.,!?:'"&()\/-]+/g, ''),
                    author: doc.author_name?.[0] || '',
                    isbn: isbn13,
                    publicationDate: doc.first_publish_year ? `${doc.first_publish_year}-01-01` : '',
                    description: `Matched via OpenLibrary: "${doc.title}"`
                };
            }
        }
    } catch (_) {}

    try {
        const gRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${cleanQ}&maxResults=1`);
        if (gRes.ok) {
            const gData = await gRes.json();
            const info = gData.items?.[0]?.volumeInfo;
            if (info) {
                const isbn13 = info.industryIdentifiers?.find(i => i.type === 'ISBN_13')?.identifier || '';
                return {
                    title: (info.title || '').replace(/[^a-zA-Zа-яА-ЯёЁ0-9\s\.,!?:'"&()\/-]+/g, ''),
                    author: info.authors?.[0] || '',
                    isbn: isbn13,
                    publicationDate: info.publishedDate ? info.publishedDate.slice(0, 10) : '',
                    description: info.description || ''
                };
            }
        }
    } catch (_) {}

    return null;
}

// Автоматически получает список живых моделей Gemini для вашего ключа
async function getLiveGeminiModels(geminiKey) {
    const preferred = ['models/gemini-3.8-flash', 'models/gemini-2.5-flash', 'models/gemini-2.5-flash-lite'];
    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey}`);
        const data = await res.json();
        if (res.ok && Array.isArray(data.models)) {
            const valid = data.models
                .filter(m =>
                    m.supportedGenerationMethods?.includes('generateContent') &&
                    /gemini/i.test(m.name) &&
                    !/embedding|tts|imagen|veo|robotics|computer-use/i.test(m.name)
                )
                .map(m => m.name);

            // Сортируем так, чтобы flash-модели были первыми
            valid.sort((a, b) => {
                const aFlash = /flash/i.test(a) ? 0 : 1;
                const bFlash = /flash/i.test(b) ? 0 : 1;
                return aFlash - bFlash;
            });
            return valid.length > 0 ? valid.slice(0, 4) : preferred;
        }
    } catch (_) {}
    return preferred;
}

// Автоматически получает список живых моделей Groq для вашего ключа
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
            // Для текста ставим llama-3.3 / llama / qwen / gpt-oss первыми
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

    // 1. Google Gemini (с автовыбором живой модели)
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

    // 2. Groq (с автовыбором живой модели на вашем аккаунте)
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

    // 3. OpenAI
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

// АНАЛИЗ ОБЛОЖКИ: Gemini Vision (по URL или файлу) -> Groq Vision -> OpenAI Vision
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

        // Если передан URL без Base64, скачиваем картинку для Gemini Vision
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

        // 1. Google Gemini Vision (с автовыбором живой модели)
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

        // 2. Groq Vision (если есть доступная Vision-модель на ключе)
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

        // 3. OpenAI Vision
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

        const bookMeta = await lookupBookByExtractedText(`${detectedTitle} ${detectedAuthor}`);

        res.json({
            source,
            detectedTitle: bookMeta?.title || detectedTitle,
            detectedAuthor: bookMeta?.author || detectedAuthor,
            detectedIsbn: bookMeta?.isbn || '',
            detectedDate: bookMeta?.publicationDate || '',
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