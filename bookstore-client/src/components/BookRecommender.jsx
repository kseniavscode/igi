import React, { useState, useMemo } from 'react';
import BookCard from './BookCard';

export default function BookRecommender({
    books = [],
    onBookRecommend,
    onAddToCart,
    onWishlist,
    onCollection
}) {
    const [preferences, setPreferences] = useState('');
    const [favoriteGenre, setFavoriteGenre] = useState('All');
    const [pipelineStep, setPipelineStep] = useState('');
    const [aiAdvice, setAiAdvice] = useState('');
    const [aiSource, setAiSource] = useState('');
    const [aiError, setAiError] = useState('');
    const [curatedBooks, setCuratedBooks] = useState([]);
    const [loading, setLoading] = useState(false);

    // useMemo: вычисляем релевантных кандидатов и рейтинг совпадения без лишних пересчётов
    const memoizedCandidates = useMemo(() => {
        const keywords = preferences.toLowerCase().split(/\s+/).filter(Boolean);
        return books
            .filter(b => favoriteGenre === 'All' || b.genre === favoriteGenre)
            .map(b => {
                let score = b.rating || 0;
                keywords.forEach(w => {
                    if (b.title.toLowerCase().includes(w) || (b.description || '').toLowerCase().includes(w)) {
                        score += 5;
                    }
                });
                return { ...b, matchScore: score };
            })
            .sort((a, b) => b.matchScore - a.matchScore);
    }, [books, preferences, favoriteGenre]);

    // Цепочка Promise: 1) Анализ предпочтений -> 2) Подбор книг (AI) -> 3) Формирование подборки
    const handleRecommendPipeline = async (e) => {
        e.preventDefault();
        setLoading(true);
        setAiError('');
        setAiAdvice('');
        setCuratedBooks([]);

        try {
            setPipelineStep('Step 1/3: Analyzing preferences...');
            const analyzedPrefs = await new Promise((resolve) => {
                setTimeout(() => {
                    resolve({
                        keywords: preferences.trim(),
                        genre: favoriteGenre,
                        candidates: memoizedCandidates
                    });
                }, 300);
            });

            setPipelineStep('Step 2/3: Matching books with AI...');
            const aiRes = await fetch('http://localhost:5000/api/ai/recommend', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    preferences: analyzedPrefs.keywords,
                    favoriteGenre: analyzedPrefs.genre
                })
            });
            const aiData = await aiRes.json();
            if (!aiRes.ok) {
                throw new Error(aiData.message || 'AI recommendation service is not connected.');
            }

            setPipelineStep('Step 3/3: Forming curated collection...');
            const finalSelection = await Promise.resolve(
                aiData.books && aiData.books.length > 0 ? aiData.books : analyzedPrefs.candidates.slice(0, 3)
            );

            setAiSource(aiData.source);
            setAiAdvice(aiData.advice);
            setCuratedBooks(finalSelection);
            setPipelineStep('Done');
            if (onBookRecommend) onBookRecommend(finalSelection);
        } catch (err) {
            setAiError(err.message);
            setPipelineStep('');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="ai_widget_box" style={{ marginTop: 0 }}>
            <h3>BookRecommender (useMemo + Promise Pipeline)</h3>
            <p style={{ marginBottom: '12px' }}>
                Catalog candidates matching filters (useMemo): <strong>{memoizedCandidates.length}</strong>
            </p>

            {aiError && <div className="auth_error">{aiError}</div>}

            <form onSubmit={handleRecommendPipeline} className="auth_form" style={{ maxWidth: '600px', marginBottom: '20px' }}>
                <label>Reading Preferences:</label>
                <input
                    type="text"
                    placeholder="e.g. dystopian future, fantasy, horror..."
                    value={preferences}
                    onChange={(e) => setPreferences(e.target.value)}
                />

                <label>Preferred Genre:</label>
                <select value={favoriteGenre} onChange={(e) => setFavoriteGenre(e.target.value)}>
                    <option value="All">All Genres</option>
                    <option value="Classic">Classic</option>
                    <option value="Fantasy">Fantasy</option>
                    <option value="Sci-Fi">Sci-Fi</option>
                    <option value="Detective">Detective</option>
                    <option value="Programming">Programming</option>
                </select>

                <button type="submit" className="button_class" disabled={loading}>
                    {loading ? pipelineStep : 'Get AI Recommendations'}
                </button>
            </form>

            {aiAdvice && (
                <div className="ai_result_card" style={{ marginBottom: '20px' }}>
                    <strong>{aiSource}:</strong>
                    <p style={{ marginTop: '6px', color: '#fff' }}>{aiAdvice}</p>
                </div>
            )}

            {curatedBooks.length > 0 && (
                <div className="books_grid">
                    {curatedBooks.map(book => (
                        <BookCard
                            key={book._id}
                            book={book}
                            onAddToCart={onAddToCart}
                            onWishlist={onWishlist}
                            onCollection={onCollection}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}