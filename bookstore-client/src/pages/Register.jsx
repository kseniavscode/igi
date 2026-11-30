import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import './Auth.css';

export default function Register() {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (username.trim().length < 3) {
            setError('Client validation: Username must be at least 3 characters.');
            return;
        }
        if (password.length < 6) {
            setError('Client validation: Password must be at least 6 characters.');
            return;
        }

        try {
            const res = await fetch('http://localhost:5000/api/users/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Registration failed');

            login(data.user);
            navigate('/');
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="auth_container">
            <h2>Create an Account</h2>
            {error && <div className="auth_error">{error}</div>}

            <form onSubmit={handleSubmit} className="auth_form">
                <label>Username:</label>
                <input type="text" required value={username} onChange={(e) => setUsername(e.target.value)} />

                <label>Email:</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />

                <label>Password (min 6 characters):</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />

                <button type="submit" className="button_class" style={{ marginTop: '10px' }}>
                    Sign Up
                </button>
            </form>
        </div>
    );
}