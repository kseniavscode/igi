import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import './Auth.css';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [googleEmail, setGoogleEmail] = useState('');
    const [showGooglePrompt, setShowGooglePrompt] = useState(false);
    const [error, setError] = useState('');
    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError('Client validation: Enter a valid email address.');
            return;
        }
        if (password.length < 6) {
            setError('Client validation: Password must be at least 6 characters.');
            return;
        }

        try {
            const res = await fetch('http://localhost:5000/api/users/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Login failed');

            login(data.user);
            navigate('/');
        } catch (err) {
            setError(err.message);
        }
    };

    const handleGoogleAuth = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const res = await fetch('http://localhost:5000/api/users/google', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: googleEmail.trim(),
                    name: googleEmail.split('@')[0]
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Google login failed');

            login(data.user);
            navigate('/');
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="auth_container">
            <h2>Account Login</h2>
            {error && <div className="auth_error">{error}</div>}

            <form onSubmit={handleSubmit} className="auth_form">
                <label>Email:</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />

                <label>Password:</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />

                <button type="submit" className="button_class" style={{ marginTop: '10px' }}>
                    Sign In
                </button>
            </form>

            <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-soft)', paddingTop: '15px', textAlign: 'center' }}>
                <button
                    type="button"
                    className="button_class"
                    style={{ width: '100%' }}
                    onClick={() => setShowGooglePrompt(!showGooglePrompt)}
                >
                    Sign in with Google Account
                </button>

                {showGooglePrompt && (
                    <form onSubmit={handleGoogleAuth} className="auth_form" style={{ marginTop: '12px' }}>
                        <input
                            type="email"
                            placeholder="your.name@gmail.com"
                            value={googleEmail}
                            onChange={(e) => setGoogleEmail(e.target.value)}
                            required
                        />
                        <button type="submit" className="button_class">Continue with Google</button>
                    </form>
                )}
            </div>
        </div>
    );
}