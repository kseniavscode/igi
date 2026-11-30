import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import BookCard from '../components/BookCard';

export default function Wishlist() {
    const { wishlist, handleWishlist, handleCollection, addToCart, isInWishlist } = useContext(CartContext);

    return (
        <div className="books_container">
            <h2 style={{ marginBottom: '15px' }}>My Wishlist ({wishlist.length})</h2>
            {wishlist.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center' }}>
                    <p>Your wishlist is empty. Click &quot;Wishlist&quot; on any book to save it here.</p>
                    <Link to="/" className="button_class" style={{ marginTop: '15px' }}>Browse Catalog</Link>
                </div>
            ) : (
                <div className="books_grid">
                    {wishlist.map(book => (
                        <BookCard
                            key={book._id}
                            book={book}
                            onAddToCart={addToCart}
                            onWishlist={handleWishlist}
                            onCollection={(b) => handleCollection(b, 'favorites')}
                            inWishlist={isInWishlist(book._id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}