import React, { useContext, useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';

export default function Cart() {
    const {
        cart,
        updateQty,
        removeFromCart,
        clearCart,
        secondsLeft,
        showNotification
    } = useContext(CartContext);
    const { user } = useContext(AuthContext);

    const [orders, setOrders] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    const userTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

    useEffect(() => {
        if (!user) {
            setOrders([]);
            return;
        }
        fetch('http://localhost:5000/api/orders?mine=true', {
            headers: { 'x-user-id': user.id }
        })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) setOrders(data);
            })
            .catch(() => {});
    }, [user]);

    const draftTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const formatTimer = (sec) => {
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const s = String(sec % 60).padStart(2, '0');
        return `${m}:${s}`;
    };

    const handlePlaceOrder = async () => {
        if (!user) {
            showNotification('Please login to place an order.', 'warning');
            navigate('/login');
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch('http://localhost:5000/api/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': user.id
                },
                body: JSON.stringify({
                    items: cart.map(item => ({ book: item._id, quantity: item.quantity }))
                })
            });

            const newOrder = await res.json();
            if (!res.ok) throw new Error(newOrder.message || 'Order failed');

            setOrders(prev => [newOrder, ...prev]);
            clearCart();
            showNotification('Order confirmed! It is now in process (locked). You can start a new draft anytime.');
        } catch (err) {
            showNotification(err.message, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateOrder = async (orderId, payload, successMsg) => {
        try {
            const res = await fetch(`http://localhost:5000/api/orders/${orderId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': user.id
                },
                body: JSON.stringify(payload)
            });
            const updated = await res.json();
            if (!res.ok) throw new Error(updated.message);
            setOrders(prev => prev.map(o => o._id === orderId ? updated : o));
            showNotification(successMsg);
        } catch (err) {
            showNotification(err.message, 'error');
        }
    };

    return (
        <div style={{ maxWidth: '1200px', margin: '0 auto 40px', display: 'flex', flexDirection: 'column', gap: '25px' }}>
            <div className="books_container" style={{ margin: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', flexWrap: 'wrap', gap: '10px' }}>
                    <h2>Current Order (Draft — Editable)</h2>
                    {secondsLeft > 0 && (
                        <span className="timer_badge">
                            Reservation Timer: <strong>{formatTimer(secondsLeft)}</strong>
                        </span>
                    )}
                </div>

                {cart.length === 0 ? (
                    <div style={{ padding: '20px', textAlign: 'center' }}>
                        <p>No items in current draft. Add books from the catalog to start a new order.</p>
                        <Link to="/" className="button_class" style={{ marginTop: '12px' }}>Browse Catalog</Link>
                    </div>
                ) : (
                    <>
                        <div className="table_wrapper">
                            <table className="timestamps_table">
                                <thead>
                                    <tr>
                                        <th>Book</th>
                                        <th>Price</th>
                                        <th>Quantity</th>
                                        <th>Subtotal</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {cart.map(item => (
                                        <tr key={item._id}>
                                            <td><Link to={`/book/${item._id}`} style={{ color: '#c9a86a' }}>{item.title}</Link></td>
                                            <td>${Number(item.price).toFixed(2)}</td>
                                            <td>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={item.stock || 99}
                                                    value={item.quantity}
                                                    style={{ width: '70px' }}
                                                    onChange={(e) => updateQty(item._id, Number(e.target.value))}
                                                />
                                            </td>
                                            <td>${(item.price * item.quantity).toFixed(2)}</td>
                                            <td>
                                                <button type="button" className="button_class delete_danger_btn" onClick={() => removeFromCart(item._id)}>
                                                    Remove
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', flexWrap: 'wrap', gap: '12px' }}>
                            <h3>Draft Total: ${draftTotal.toFixed(2)}</h3>
                            <div style={{ display: 'flex', gap: '12px' }}>
                                <button type="button" className="button_class" onClick={clearCart}>Clear Draft</button>
                                <button type="button" className="button_class" disabled={submitting} onClick={handlePlaceOrder}>
                                    {submitting ? 'Confirming...' : 'Confirm Order (Send to Process)'}
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {user && orders.map(order => (
                <div key={order._id} className="books_container" style={{ margin: 0, borderColor: '#c9a86a' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3>My Order #{order._id.slice(-6)} (Locked — In Process)</h3>
                        <span className="timer_badge" style={{ borderColor: '#f5b942', color: '#f5b942' }}>
                            Status: <strong>{order.status.toUpperCase()}</strong> | Paid: <strong>{order.isPaid ? 'YES' : 'NO'}</strong>
                        </span>
                    </div>

                    <div className="table_wrapper">
                        <table className="timestamps_table">
                            <thead>
                                <tr>
                                    <th>Book</th>
                                    <th>Price</th>
                                    <th>Quantity</th>
                                    <th>Subtotal</th>
                                </tr>
                            </thead>
                            <tbody>
                                {order.items.map((it, idx) => (
                                    <tr key={idx}>
                                        <td>{it.book?.title || 'Book'}</td>
                                        <td>${Number(it.price).toFixed(2)}</td>
                                        <td>{it.quantity} pcs.</td>
                                        <td>${(it.price * it.quantity).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '15px', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                            <strong>Total: ${Number(order.totalAmount).toFixed(2)}</strong>
                            <div style={{ fontSize: '12px', color: '#d4c4c4', marginTop: '4px' }}>
                                Created ({userTZ}): {new Date(order.createdAt).toLocaleString()} | UTC: {new Date(order.createdAt).toUTCString()}
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            {!order.isPaid && order.status !== 'cancelled' && (
                                <button
                                    type="button"
                                    className="button_class"
                                    onClick={() => handleUpdateOrder(order._id, { isPaid: true, status: 'processing' }, 'Order paid!')}
                                >
                                    Pay Order
                                </button>
                            )}
                            {order.status === 'pending' && (
                                <button
                                    type="button"
                                    className="button_class delete_danger_btn"
                                    onClick={() => handleUpdateOrder(order._id, { status: 'cancelled', cancellationReason: 'Cancelled by user' }, 'Order cancelled.')}
                                >
                                    Cancel Order
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}