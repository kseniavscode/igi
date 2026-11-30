import React, { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import BookCard from './BookCard';
import './BookList.css';

export default function BookList() {
    const [books, setBooks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('newest');
    const [genre, setGenre] = useState('All');
    const [viewMode, setViewMode] = useState('grid');
    const [listTab, setListTab] = useState('all');

    const navigate = useNavigate();

    const {
        addToCart,
        wishlist,
        handleWishlist,
        isInWishlist,
        collections,
        handleCollection,
        showNotification
    } = useContext(CartContext);

    const isInAnyCollection = (bookId) =>
        collections.some(col => col.books.some(b => b._id === bookId));

    const fetchBooks = (searchVal = search, sortVal = sort, genreVal = genre) => {
        setLoading(true);
        const params = new URLSearchParams();
        if (searchVal) params.append('search', searchVal);
        if (sortVal) params.append('sort', sortVal);
        if (genreVal && genreVal !== 'All') params.append('genre', genreVal);

        fetch(`http://localhost:5000/api/books?${params.toString()}`)
            .then(res => {
                if (!res.ok) throw new Error('Network response was not ok');
                return res.json();
            })
            .then(data => {
                setBooks(Array.isArray(data) ? data : []);
                setLoading(false);
            })
            .catch(err => {
                setError(err.message);
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchBooks(search, sort, genre);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sort, genre]);

    const handleSearchKeyDown = (e) => {
        if (e.key === 'Enter') fetchBooks(search, sort, genre);
    };

    const handleBookClubClick = () => {
        showNotification('Opening Book Club & Shared Quotes...');
        navigate('/book-club');
    };

    const collectedCount = books.filter(b => isInAnyCollection(b._id)).length;

    const visibleBooks = books.filter(b => {
        if (listTab === 'wishlist') return isInWishlist(b._id);
        if (listTab === 'collection') return isInAnyCollection(b._id);
        return true;
    });

    const userTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

    if (error) return <div className="error_msg">Error: {error}</div>;

    return (
        <div className="books_container">
            <div className="catalog_controls">
                <div className="search_bar">
                    <input
                        type="text"
                        placeholder="Search by title, author or genre..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                    />
                    <button type="button" className="button_class" onClick={() => fetchBooks(search, sort, genre)}>
                        Search
                    </button>
                </div>

                <div className="filter_bar">
                    <select value={genre} onChange={(e) => setGenre(e.target.value)}>
                        <option value="All">All Genres</option>
                        <option value="Classic">Classic</option>
                        <option value="Fantasy">Fantasy</option>
                        <option value="Romantic">Romantic</option>
                        <option value="Sci-Fi">Sci-Fi</option>
                        <option value="Detective">Detective</option>
                        <option value="Programming">Programming</option>
                        <option value="Other">Other</option>
                    </select>

                    <select value={sort} onChange={(e) => setSort(e.target.value)}>
                        <option value="newest">Sort: Newest</option>
                        <option value="title_asc">Title: A → Z</option>
                        <option value="title_desc">Title: Z → A</option>
                        <option value="price_asc">Price: Low to High</option>
                        <option value="price_desc">Price: High to Low</option>
                    </select>

                    <button
                        type="button"
                        className="button_class"
                        onClick={() => setViewMode(viewMode === 'grid' ? 'table' : 'grid')}
                    >
                        {viewMode === 'grid' ? 'Table View (UTC/Local)' : 'Grid View'}
                    </button>

                    <button type="button" className="button_class" onClick={handleBookClubClick}>
                        Book Club
                    </button>
                </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <button
                    type="button"
                    className="button_class"
                    style={{ opacity: listTab === 'all' ? 1 : 0.65 }}
                    onClick={() => setListTab('all')}
                >
                    All Books ({books.length})
                </button>
                <button
                    type="button"
                    className="button_class"
                    style={{ opacity: listTab === 'wishlist' ? 1 : 0.65 }}
                    onClick={() => setListTab('wishlist')}
                >
                    Wishlist ({wishlist.length})
                </button>
                <button
                    type="button"
                    className="button_class"
                    style={{ opacity: listTab === 'collection' ? 1 : 0.65 }}
                    onClick={() => setListTab('collection')}
                >
                    In Collections ({collectedCount})
                </button>
            </div>

            {loading ? (
                <div className="loading_msg">Loading books from database...</div>
            ) : visibleBooks.length === 0 ? (
                <div className="loading_msg">No books in this view.</div>
            ) : viewMode === 'grid' ? (
                <div className="books_grid">
                    {visibleBooks.map(book => (
                        <BookCard
                            key={book._id}
                            book={book}
                            onAddToCart={addToCart}
                            onWishlist={handleWishlist}
                            onCollection={(b) => handleCollection(b, 'favorites')}
                            inWishlist={isInWishlist(book._id)}
                            inCollection={isInAnyCollection(book._id)}
                            defaultBadge={book.genre}
                        />
                    ))}
                </div>
            ) : (
                <div className="table_wrapper">
                    <table className="timestamps_table">
                        <thead>
                            <tr>
                                <th>Title</th>
                                <th>Author</th>
                                <th>Rating</th>
                                <th>Price</th>
                                <th>Created ({userTZ})</th>
                                <th>Created (UTC)</th>
                                <th>Updated ({userTZ})</th>
                                <th>Updated (UTC)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleBooks.map(b => (
                                <tr key={b._id}>
                                    <td><Link to={`/book/${b._id}`} style={{ color: '#c9a86a' }}>{b.title}</Link></td>
                                    <td>{b.author ? b.author.name : 'Unknown'}</td>
                                    <td>★ {b.rating > 0 ? `${b.rating} (${b.ratingsCount})` : '-'}</td>
                                    <td>${Number(b.price).toFixed(2)}</td>
                                    <td>{b.createdAt ? new Date(b.createdAt).toLocaleString() : '-'}</td>
                                    <td>{b.createdAt ? new Date(b.createdAt).toUTCString() : '-'}</td>
                                    <td>{b.updatedAt ? new Date(b.updatedAt).toLocaleString() : '-'}</td>
                                    <td>{b.updatedAt ? new Date(b.updatedAt).toUTCString() : '-'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}