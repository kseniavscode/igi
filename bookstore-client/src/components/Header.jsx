import React, { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import './Header.css';

export default function Header() {
    const { user, logout } = useContext(AuthContext);
    const { cart } = useContext(CartContext);
    const navigate = useNavigate();
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    return (
        <header className="site_header">
            <div className="header_top">
                <div className="brand_logo">
                    <Link to="/" className="logo_link">
                        <h1>BookStore</h1>
                    </Link>
                </div>

                <div className="timezone_widget">
                    <div className="time_item">
                        <span className="time_label">Local ({userTimeZone}):</span>
                        <strong className="time_value">{currentTime.toLocaleString()}</strong>
                    </div>
                    <div className="time_item">
                        <span className="time_label">UTC (Standard):</span>
                        <strong className="time_value">{currentTime.toUTCString()}</strong>
                    </div>
                </div>

                <div className="auth_links">
                    {!user ? (
                        <>
                            <Link to="/login" className="nav_btn">Login</Link>
                            <Link to="/register" className="nav_btn">Register</Link>
                        </>
                    ) : (
                        <div className="user_profile_box">
                            <span className="user_greeting">
                                {user.username} <small className="user_role">[{user.role}]</small>
                            </span>
                            <button type="button" onClick={handleLogout} className="button_class logout_btn">
                                Logout
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <nav className="header_nav">
                <Link to="/" className="nav_link">Catalog</Link>
                <Link to="/ai-assistant" className="nav_link">BookRecommender (AI)</Link>
                <Link to="/wishlist" className="nav_link">Wishlist</Link>
                <Link to="/collections" className="nav_link">Collections</Link>
                <Link to="/book-club" className="nav_link">Book Club</Link>
                <Link to="/cart" className="nav_link">Cart ({totalCartItems})</Link>

                {user && user.role === 'user' && (
                    <Link to="/orders" className="nav_link">My Orders</Link>
                )}

                {user && (user.role === 'manager' || user.role === 'admin') && (
                    <>
                        <Link to="/manage-orders" className="nav_link">Orders Management</Link>
                        <Link to="/add-book" className="nav_link">Add Book</Link>
                    </>
                )}

                {user && user.role === 'admin' && (
                    <Link to="/users" className="nav_link admin_link">Users</Link>
                )}
            </nav>
        </header>
    );
}