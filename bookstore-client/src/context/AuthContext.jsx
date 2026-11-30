import React, { createContext, useState } from 'react';

export const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        try {
            const saved = localStorage.getItem('bookstore_auth');
            return saved ? JSON.parse(saved) : null;
        } catch (_) {
            return null;
        }
    });

    const login = (userData) => {
        setUser(userData);
        localStorage.setItem('bookstore_auth', JSON.stringify(userData));
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('bookstore_auth');
    };

    return (
        <AuthContext.Provider value={{ user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}