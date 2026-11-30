import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';

export default function Orders() {
    const { user } = useContext(AuthContext);
    const { showNotification } = useContext(CartContext);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    const isStaff = user && (user.role === 'manager' || user.role === 'admin');
    const userTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

    useEffect(() => {
        if (!user) return;
        fetch('http://localhost:5000/api/orders', {
            headers: { 'x-user-id': user.id }
        })
            .then(res => res.json())
            .then(data => {
                setOrders(Array.isArray(data) ? data : []);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, [user]);

    const handleUpdateOrder = async (orderId, payload) => {
        try {
            const res = await fetch(`http://localhost:5000/api/orders/${orderId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': user.id
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message);
            setOrders(prev => prev.map(o => o._id === orderId ? data : o));
            showNotification('Order updated!');
        } catch (err) {
            showNotification(err.message, 'error');
        }
    };

    if (!user) return <div className="books_container"><p>Please login to view orders.</p></div>;
    if (loading) return <div className="books_container"><p>Loading orders...</p></div>;

    return (
        <div className="books_container">
            <h2 style={{ marginBottom: '20px' }}>{isStaff ? 'Orders Management (All Customers)' : 'My Orders'}</h2>
            {orders.length === 0 ? (
                <p>No orders found.</p>
            ) : (
                <div className="table_wrapper">
                    <table className="timestamps_table">
                        <thead>
                            <tr>
                                <th>Order ID</th>
                                {isStaff && <th>Customer</th>}
                                <th>Items</th>
                                <th>Total</th>
                                <th>Status</th>
                                <th>Paid</th>
                                <th>Created ({userTZ})</th>
                                <th>Created (UTC)</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map(order => (
                                <tr key={order._id}>
                                    <td><code>{order._id.slice(-6)}</code></td>
                                    {isStaff && <td>{order.user?.username || order.user?.email}</td>}
                                    <td>
                                        {order.items.map((it, idx) => (
                                            <div key={idx}>{it.book?.title || 'Book'} × {it.quantity}</div>
                                        ))}
                                    </td>
                                    <td>${Number(order.totalAmount).toFixed(2)}</td>
                                    <td>
                                        {isStaff ? (
                                            <select
                                                value={order.status}
                                                onChange={(e) => handleUpdateOrder(order._id, { status: e.target.value })}
                                            >
                                                <option value="pending">pending</option>
                                                <option value="processing">processing</option>
                                                <option value="completed">completed</option>
                                                <option value="cancelled">cancelled</option>
                                            </select>
                                        ) : (
                                            <strong>{order.status}</strong>
                                        )}
                                    </td>
                                    <td>{order.isPaid ? 'Yes' : 'No'}</td>
                                    <td>{new Date(order.createdAt).toLocaleString()}</td>
                                    <td>{new Date(order.createdAt).toUTCString()}</td>
                                    <td style={{ display: 'flex', gap: '6px' }}>
                                        {!order.isPaid && order.status !== 'cancelled' && (
                                            <button
                                                type="button"
                                                className="button_class"
                                                onClick={() => handleUpdateOrder(order._id, { isPaid: true, status: 'processing' })}
                                            >
                                                Pay
                                            </button>
                                        )}
                                        {order.status === 'pending' && (
                                            <button
                                                type="button"
                                                className="button_class delete_danger_btn"
                                                onClick={() => handleUpdateOrder(order._id, { status: 'cancelled', cancellationReason: 'Cancelled' })}
                                            >
                                                Cancel
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}