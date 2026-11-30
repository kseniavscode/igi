import React, { useState } from 'react';

const ReviewAnalyzer = ({ bookId, bookTitle = 'Selected Book', onReviewAnalyze }) => {
    const [reviewText, setReviewText] = useState('');
    const [isFocused, setIsFocused] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    const handleAnalyzeSubmit = async (e) => {
        e.preventDefault();
        if (reviewText.trim().length < 5) {
            setError('Write at least 5 characters for AI analysis.');
            return;
        }

        setAnalyzing(true);
        setError('');
        setResult(null);

        try {
            const res = await fetch('http://localhost:5000/api/ai/analyze-review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reviewText })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Analysis failed');

            setResult(data);
            if (onReviewAnalyze) onReviewAnalyze(bookId, data);
        } catch (err) {
            setError(err.message);
        } finally {
            setAnalyzing(false);
        }
    };

    return (
        <div className="ai_widget_box">
            <h4>ReviewAnalyzer — AI Sentiment Analysis ({bookTitle})</h4>
            <p className="ai_hint">Write a review below to analyze tone and sentiment via AI.</p>

            <form onSubmit={handleAnalyzeSubmit} className="ai_review_form">
                <textarea
                    rows="3"
                    className={isFocused ? 'textarea_focused' : ''}
                    placeholder="Write your impression of the book..."
                    value={reviewText}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    onChange={(e) => { setReviewText(e.target.value); setError(''); }}
                />
                {error && <div className="auth_error">{error}</div>}
                <button type="submit" className="button_class" disabled={analyzing}>
                    {analyzing ? 'Analyzing...' : 'Analyze Review'}
                </button>
            </form>

            {result && (
                <div className="ai_result_card">
                    <strong>Source:</strong> {result.source}<br />
                    {result.sentiment ? (
                        <>
                            <strong>Sentiment:</strong> {result.sentiment} ({result.score}/10)<br />
                            <span>{result.summary}</span>
                        </>
                    ) : (
                        <span>{result.analysis}</span>
                    )}
                </div>
            )}
        </div>
    );
};

export default ReviewAnalyzer;