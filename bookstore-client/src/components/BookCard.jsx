import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const BookCard = ({
    book,
    onAddToCart,
    onWishlist,
    onCollection,
    inWishlist = false,
    inCollection = false,
    defaultBadge = 'Edition'
}) => {
    const [isHovered, setIsHovered] = useState(false);

    const getCoverSrc = (cover) => {
        if (!cover) return 'http://localhost:5000/static/images/default_cover.png';
        if (cover.startsWith('http') || cover.startsWith('data:')) return cover;
        return `http://localhost:5000${cover}`;
    };

    return (
        <div
            className={`book_card ${isHovered ? 'book_card_active' : ''}`}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <Link to={`/book/${book._id}`}>
                <img className="book_cover" src={getCoverSrc(book.cover)} alt={book.title} />
            </Link>

            <h3 className="book_title">
                <Link to={`/book/${book._id}`}>{book.title}</Link>
            </h3>
            <p className="book_author">by {book.author ? book.author.name : 'Unknown'}</p>

            {/* Реальный рейтинг из OpenLibrary / Google Books */}
            <div style={{ fontSize: '13px', color: '#f5b942', marginBottom: '6px' }}>
                ★ {book.rating > 0 ? `${book.rating} (${book.ratingsCount} reviews)` : 'Not rated yet'}
            </div>

            <small className="book_genre">
                <em>{book.genre || defaultBadge}</em> | Stock: {book.stock}
            </small>
            <p className="book_price">${Number(book.price || 0).toFixed(2)}</p>

            <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                {onWishlist && (
                    <button
                        type="button"
                        className="button_class"
                        style={{ flex: 1, padding: '5px', fontSize: '11px' }}
                        onClick={() => onWishlist(book)}
                    >
                        {inWishlist ? 'In Wishlist ✓' : 'Wishlist'}
                    </button>
                )}
                {onCollection && (
                    <button
                        type="button"
                        className="button_class"
                        style={{ flex: 1, padding: '5px', fontSize: '11px' }}
                        onClick={() => onCollection(book)}
                    >
                        {inCollection ? 'Collected ✓' : 'Collection'}
                    </button>
                )}
            </div>

            <button
                type="button"
                className="button_class add_to_cart_btn"
                disabled={book.stock <= 0}
                onClick={(e) => onAddToCart && onAddToCart(book, e)}
            >
                {book.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
            </button>
        </div>
    );
};

BookCard.defaultProps = {
    defaultBadge: 'Classic Edition'
};

export default BookCard;