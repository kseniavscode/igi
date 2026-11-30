import React, { useContext, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';

export default function BookClub() {
    const { clubMemberships, quotes, handleQuoteShare, showNotification } = useContext(CartContext);
    const { user } = useContext(AuthContext);

    const [activeBookId, setActiveBookId] = useState(clubMemberships[0]?._id || '');
    const [messages, setMessages] = useState([]);
    const [comment, setComment] = useState('');
    const [loadingMsgs, setLoadingMsgs] = useState(false);

    // Если список клубов изменился — выбираем первую доступную вкладку
    useEffect(() => {
        if (clubMemberships.length > 0 && !clubMemberships.some(b => b._id === activeBookId)) {
            setActiveBookId(clubMemberships[0]._id);
        }
    }, [clubMemberships, activeBookId]);

    // Загружаем переписку ТОЛЬКО выбранной книги
    useEffect(() => {
        if (!activeBookId) {
            setMessages([]);
            return;
        }
        setLoadingMsgs(true);
        fetch(`http://localhost:5000/api/book-club/${activeBookId}`)
            .then(res => res.json())
            .then(data => {
                setMessages(Array.isArray(data) ? data : []);
                setLoadingMsgs(false);
            })
            .catch(() => setLoadingMsgs(false));
    }, [activeBookId]);

    const activeBook = clubMemberships.find(b => b._id === activeBookId);
    const bookQuotes = quotes.filter(q => !activeBook || q.bookTitle === activeBook.title);

    const handlePost = async (e) => {
        e.preventDefault();
        if (!user) {
            showNotification('Please login to send messages in the Book Club.', 'warning');
            return;
        }
        if (!comment.trim() || !activeBookId) return;

        try {
            const res = await fetch(`http://localhost:5000/api/book-club/${activeBookId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': user.id
                },
                body: JSON.stringify({ text: comment.trim() })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message);

            setMessages(prev => [data, ...prev]);
            setComment('');
            showNotification(`Message sent to "${activeBook?.title}" club!`);
        } catch (err) {
            showNotification(err.message, 'error');
        }
    };

    return (
        <div className="books_container">
            <h2 style={{ marginBottom: '15px' }}>Book Club Rooms</h2>

            {clubMemberships.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center' }}>
                    <p>You haven&apos;t joined any book club yet. Open any book and click &quot;Join Book Club&quot; to enter its room.</p>
                    <Link to="/" className="button_class" style={{ marginTop: '15px' }}>Browse Catalog</Link>
                </div>
            ) : (
                <>
                    {/* Вкладки для переключения между книгами, в клубах которых вы состоите */}
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '20px' }}>
                        {clubMemberships.map(book => (
                            <button
                                key={book._id}
                                type="button"
                                className="button_class"
                                style={{
                                    borderColor: activeBookId === book._id ? '#f5b942' : undefined,
                                    opacity: activeBookId === book._id ? 1 : 0.65
                                }}
                                onClick={() => setActiveBookId(book._id)}
                            >
                                {book.title}
                            </button>
                        ))}
                    </div>

                    {activeBook && (
                        <div className="ai_widget_box" style={{ marginTop: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                                <h3>Club Room: &ldquo;{activeBook.title}&rdquo;</h3>
                                <Link to={`/book/${activeBook._id}`} className="button_class">Open Book</Link>
                            </div>
                            <p style={{ margin: '6px 0 15px', fontSize: '13px' }}>
                                Only members who joined &ldquo;{activeBook.title}&rdquo; chat in this room.
                            </p>

                            <form onSubmit={handlePost} className="auth_form" style={{ maxWidth: '600px' }}>
                                <textarea
                                    rows="3"
                                    placeholder={`Discuss "${activeBook.title}" with other members...`}
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    required
                                />
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="submit" className="button_class">Send Message</button>
                                    <button
                                        type="button"
                                        className="button_class"
                                        onClick={() => comment.trim() && handleQuoteShare(activeBook.title, comment)}
                                    >
                                        Save as Quote
                                    </button>
                                </div>
                            </form>

                            <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {loadingMsgs ? (
                                    <p>Loading messages...</p>
                                ) : messages.length === 0 ? (
                                    <p>No messages in &ldquo;{activeBook.title}&rdquo; club yet. Be the first!</p>
                                ) : (
                                    messages.map(m => (
                                        <div key={m._id} className="ai_result_card" style={{ marginTop: 0 }}>
                                            <strong>{m.user?.username || 'Reader'}</strong>{' '}
                                            <small>({new Date(m.createdAt).toLocaleString()})</small>
                                            <p style={{ color: '#fff', marginTop: '4px' }}>{m.text}</p>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}

            <div className="ai_widget_box">
                <h4>Shared Quotes {activeBook ? `for "${activeBook.title}"` : ''} ({bookQuotes.length})</h4>
                {bookQuotes.length === 0 ? (
                    <p>No shared quotes for this book yet.</p>
                ) : (
                    bookQuotes.map(q => (
                        <div key={q.id} className="ai_result_card">
                            <strong>{q.bookTitle}</strong>
                            <p style={{ color: '#fff', marginTop: '4px' }}>&ldquo;{q.quote}&rdquo;</p>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}