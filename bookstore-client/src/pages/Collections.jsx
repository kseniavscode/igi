import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';

export default function Collections() {
    const { collections, createCollection, removeFromCollection, addToCart } = useContext(CartContext);
    const [newName, setNewName] = useState('');

    const handleCreate = (e) => {
        e.preventDefault();
        if (!newName.trim()) return;
        createCollection(newName);
        setNewName('');
    };

    return (
        <div className="books_container">
            <h2 style={{ marginBottom: '15px' }}>My Book Collections</h2>

            <form onSubmit={handleCreate} style={{ display: 'flex', gap: '10px', marginBottom: '25px', maxWidth: '500px' }}>
                <input
                    type="text"
                    style={{ flexGrow: 1 }}
                    placeholder="New collection name..."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                />
                <button type="submit" className="button_class">Create Collection</button>
            </form>

            {collections.map(col => (
                <div key={col.id} className="ai_widget_box" style={{ marginTop: '15px' }}>
                    <h3 style={{ marginBottom: '12px' }}>{col.name} ({col.books.length})</h3>
                    {col.books.length === 0 ? (
                        <p>No books in this collection yet.</p>
                    ) : (
                        <div className="table_wrapper">
                            <table className="timestamps_table">
                                <thead>
                                    <tr>
                                        <th>Title</th>
                                        <th>Genre</th>
                                        <th>Price</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {col.books.map(b => (
                                        <tr key={b._id}>
                                            <td><Link to={`/book/${b._id}`} style={{ color: '#c9a86a' }}>{b.title}</Link></td>
                                            <td>{b.genre}</td>
                                            <td>${Number(b.price).toFixed(2)}</td>
                                            <td style={{ display: 'flex', gap: '8px' }}>
                                                <button type="button" className="button_class" onClick={() => addToCart(b)}>Add to Cart</button>
                                                <button type="button" className="button_class delete_danger_btn" onClick={() => removeFromCollection(col.id, b._id)}>Remove</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}