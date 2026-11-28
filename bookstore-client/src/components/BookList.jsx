import React, { useState, useEffect } from 'react';
import './BookList.css';

export default function BookList() {
    const [books, setBooks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetch('http://localhost:5000/api/books').then((response) => {
            if (!response.ok){
                throw new Error('Network response was not ok');
            }
            return response.json();
        }).then((data) => {
            setBooks(data);
            setLoading(false);
        }).catch((error) => {
            setError(error);
            setLoading(false);
        });
    }, []);

    if (loading) {
        return <div className="message">Loading...</div>;
    }
    if (error) {
        return <div className="message">Error: {error.message}</div>;
    }

    return (
        <div className="books_container">
            <h2 className="books_title">Book List</h2>
            <div className="books_grid">
                {
                    books.map(book => (
                        <div key={book.id} className="book_card">
                            <img className="book_cover" src={book.cover || '/static/images/default_cover.png'} alt={book.title} />
                            <h3 className="book_title">{book.title}</h3>
                            <p className="book_author">by {book.author.name}</p>
                            <small className="book_genre"><em>{book.genre}</em></small>
                            <p className="book_price">${book.price.toFixed(2)}</p>
                        </div>
                    ))
                }
            </div>
        </div>
    );
}