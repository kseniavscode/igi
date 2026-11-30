import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import ReadingTracker from '../components/ReadingTracker';
import ReviewAnalyzer from '../components/ReviewAnalyzer';
import './BookDetail.css';

export default function BookDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);
    const {
        addToCart,
        handleWishlist,
        isInWishlist,
        handleCollection,
        handleQuoteShare,
        handleBookClub,
        showNotification
    } = useContext(CartContext);

    const isStaffOrAdmin = user && (user.role === 'admin' || user.role === 'manager');

    const [book, setBook] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [formData, setFormData] = useState({
        isbn: '',
        title: '',
        authorName: '',
        genre: 'Classic',
        price: '',
        stock: '',
        publicationDate: '',
        cover: '',
        description: ''
    });

    useEffect(() => {
        setLoading(true);
        setError(null);

        fetch(`http://localhost:5000/api/books/${id}`)
            .then(res => {
                if (!res.ok) throw new Error('Book not found');
                return res.json();
            })
            .then(data => {
                setBook(data);
                setFormData({
                    isbn: data.isbn || '',
                    title: data.title || '',
                    authorName: data.author ? data.author.name : '',
                    genre: data.genre || 'Other',
                    price: data.price ?? 0,
                    stock: data.stock ?? 0,
                    publicationDate: data.publicationDate ? String(data.publicationDate).slice(0, 10) : '',
                    cover: data.cover || '',
                    description: data.description || ''
                });
                setLoading(false);
            })
            .catch(err => {
                setError(err.message);
                setLoading(false);
            });
    }, [id]);

    const getCoverSrc = (cover) => {
        if (!cover) return 'http://localhost:5000/static/images/default_cover.png';
        if (cover.startsWith('http') || cover.startsWith('data:')) return cover;
        return `http://localhost:5000${cover}`;
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleCoverFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onloadend = async () => {
            try {
                const res = await fetch('http://localhost:5000/api/books/upload-cover', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-user-id': user.id
                    },
                    body: JSON.stringify({ imageBase64: reader.result, fileName: file.name })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.message);
                setFormData(prev => ({ ...prev, cover: data.coverUrl }));
                showNotification('New cover uploaded! Click "Save Changes" to apply.');
            } catch (err) {
                showNotification('Upload error: ' + err.message, 'error');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSaveChanges = async (e) => {
        e.preventDefault();
        try {
            const res = await fetch(`http://localhost:5000/api/books/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': user.id
                },
                body: JSON.stringify({
                    isbn: formData.isbn,
                    title: formData.title,
                    authorName: formData.authorName,
                    genre: formData.genre,
                    price: Number(formData.price),
                    stock: Number(formData.stock),
                    publicationDate: formData.publicationDate,
                    cover: formData.cover,
                    description: formData.description
                })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Update failed');

            setBook(data);
            showNotification('Book data updated successfully!');
        } catch (err) {
            showNotification('Validation error: ' + err.message, 'error');
        }
    };

    const handleDeleteBook = async () => {
        const confirmed = window.confirm(`Are you sure you want to delete "${book.title}"?`);
        if (!confirmed) return;

        try {
            const res = await fetch(`http://localhost:5000/api/books/${id}`, {
                method: 'DELETE',
                headers: { 'x-user-id': user.id }
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Delete failed');

            showNotification('Book deleted successfully!');
            navigate('/');
        } catch (err) {
            showNotification('Error deleting book: ' + err.message, 'error');
        }
    };

    const onQuoteShareHandler = (payload) => {
        if (payload && payload.quote) {
            handleQuoteShare(payload.title || book.title, payload.quote);
        } else {
            const defaultQuote = `${book.title} — ${book.author ? book.author.name : 'Unknown'}: "${(book.description || '').slice(0, 120)}"`;
            handleQuoteShare(book.title, defaultQuote);
        }
    };

    if (loading) return <div className="loading_msg">Loading book details...</div>;
    if (error) return <div className="error_msg">Error: {error}</div>;
    if (!book) return <div className="error_msg">Book not found.</div>;

    const userTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

    return (
        <div className="book_detail_container">
            <Link to="/" className="back_btn">Back to Catalog</Link>

            <div className="book_detail_content">
                <div className="book_detail_img_box">
                    <img
                        src={getCoverSrc(isStaffOrAdmin ? formData.cover : book.cover)}
                        alt={book.title}
                        className="detail_cover"
                    />
                </div>

                {isStaffOrAdmin ? (
                    <form className="book_detail_info edit_mode_form" onSubmit={handleSaveChanges}>
                        <div className="edit_field_row">
                            <label>Title:</label>
                            <input type="text" name="title" value={formData.title} onChange={handleChange} required />
                        </div>

                        <div className="edit_field_row">
                            <label>Author:</label>
                            <input type="text" name="authorName" value={formData.authorName} onChange={handleChange} required />
                        </div>

                        <div className="edit_field_row">
                            <label>Genre:</label>
                            <select name="genre" value={formData.genre} onChange={handleChange}>
                                <option value="Classic">Classic</option>
                                <option value="Fantasy">Fantasy</option>
                                <option value="Romantic">Romantic</option>
                                <option value="Sci-Fi">Sci-Fi</option>
                                <option value="Detective">Detective</option>
                                <option value="Programming">Programming</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        <div className="edit_field_row">
                            <label>ISBN (13 digits):</label>
                            <input type="text" name="isbn" value={formData.isbn} onChange={handleChange} required />
                        </div>

                        <div className="edit_field_row">
                            <label>Published Date:</label>
                            <input type="date" name="publicationDate" value={formData.publicationDate} onChange={handleChange} required />
                        </div>

                        <div className="edit_field_row_split">
                            <div className="edit_field_row">
                                <label>Price ($):</label>
                                <input type="number" step="0.01" min="0" name="price" value={formData.price} onChange={handleChange} required />
                            </div>
                            <div className="edit_field_row">
                                <label>Stock (pcs):</label>
                                <input type="number" min="0" name="stock" value={formData.stock} onChange={handleChange} required />
                            </div>
                        </div>

                        <div className="edit_field_row">
                            <label>Cover URL or Upload New Image:</label>
                            <input type="text" name="cover" value={formData.cover} onChange={handleChange} />
                            <input type="file" accept="image/*" onChange={handleCoverFileChange} style={{ marginTop: '6px' }} />
                        </div>

                        <div className="edit_field_row">
                            <label>Description:</label>
                            <textarea name="description" rows="4" value={formData.description} onChange={handleChange} />
                        </div>

                        <div className="detail_bottom admin_actions">
                            <button type="submit" className="button_class">Save Changes</button>
                            <button type="button" onClick={handleDeleteBook} className="button_class delete_danger_btn">
                                Delete Book
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="book_detail_info">
                        <h2>{book.title}</h2>
                        <p className="detail_author">
                            Author: <strong>{book.author ? book.author.name : 'Unknown'}</strong>
                            {book.author && book.author.country ? ` (${book.author.country})` : ''}
                        </p>
                        <p className="detail_genre">Genre: <em>{book.genre}</em></p>
                        <p className="detail_isbn">ISBN: <code>{book.isbn}</code></p>
                        <p className="detail_date">
                            Published: {book.publicationDate ? new Date(book.publicationDate).toLocaleDateString() : 'Unknown'}
                        </p>
                        <p className="detail_stock">In Stock: <strong>{book.stock}</strong> pcs.</p>

                        <div style={{ color: '#f5b942', fontWeight: 'bold', margin: '4px 0' }}>
                            ★ {book.rating > 0 ? `${book.rating} (${book.ratingsCount} reviews)` : 'Not rated yet'}
                        </div>

                        <div className="detail_desc_box">
                            <h4>Description:</h4>
                            <p>{book.description}</p>
                        </div>

                        <div className="detail_bottom">
                            <span className="detail_price">${Number(book.price || 0).toFixed(2)}</span>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button type="button" className="button_class" onClick={() => handleWishlist(book)}>
                                    {isInWishlist(book._id) ? 'In Wishlist ✓' : 'Wishlist'}
                                </button>
                                <button type="button" className="button_class" onClick={() => handleCollection(book, 'favorites')}>
                                    Collection
                                </button>
                                <button type="button" className="button_class" onClick={() => onQuoteShareHandler(null)}>
                                    Share Quote
                                </button>
                                <button
                                    type="button"
                                    className="button_class"
                                    disabled={book.stock <= 0}
                                    onClick={() => addToCart(book)}
                                >
                                    {book.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <div className="timestamps_panel">
                <h4>Database Timestamps</h4>
                <table className="timestamps_table">
                    <thead>
                        <tr>
                            <th>Event</th>
                            <th>Local Time ({userTZ})</th>
                            <th>UTC Time</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Created At</td>
                            <td>{book.createdAt ? new Date(book.createdAt).toLocaleString() : '-'}</td>
                            <td>{book.createdAt ? new Date(book.createdAt).toUTCString() : '-'}</td>
                        </tr>
                        <tr>
                            <td>Last Updated</td>
                            <td>{book.updatedAt ? new Date(book.updatedAt).toLocaleString() : '-'}</td>
                            <td>{book.updatedAt ? new Date(book.updatedAt).toUTCString() : '-'}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" className="button_class" onClick={() => handleBookClub(book)}>
                    Join Book Club
                </button>
                <Link to="/book-club" className="button_class">
                    Go to Book Club
                </Link>
            </div>

            <ReadingTracker
                bookId={book._id}
                bookTitle={book.title}
                onReadingTrack={(bId, page) => console.log('Tracked page:', bId, page)}
                onQuoteShare={onQuoteShareHandler}
            />

            <ReviewAnalyzer
                bookId={book._id}
                bookTitle={book.title}
                onReviewAnalyze={(bId, data) => showNotification(`Review analyzed (${data.sentiment || 'done'})!`)}
            />
        </div>
    );
}