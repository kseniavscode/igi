import React, { useState, useEffect, useContext } from 'react';
import { CartContext } from '../context/CartContext';
import BookRecommender from '../components/BookRecommender';

export default function AiAssistant() {
    const [books, setBooks] = useState([]);
    const { addToCart, handleWishlist, handleCollection, showNotification } = useContext(CartContext);

    useEffect(() => {
        fetch('http://localhost:5000/api/books')
            .then(res => res.json())
            .then(data => setBooks(Array.isArray(data) ? data : []))
            .catch(() => {});
    }, []);

    return (
        <div className="books_container">
            <BookRecommender
                books={books}
                onAddToCart={addToCart}
                onBookRecommend={(list) => showNotification(`AI curated ${list.length} books for you!`)}
                onWishlist={handleWishlist}
                onCollection={(b) => handleCollection(b, 'favorites')}
            />
        </div>
    );
}