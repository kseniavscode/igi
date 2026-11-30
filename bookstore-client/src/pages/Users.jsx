import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

export default function Users() {
    const { user } = useContext(AuthContext);
    const [users, setUsers] = useState([]);
    const userTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

    useEffect(() => {
        if (!user || user.role !== 'admin') return;
        fetch('http://localhost:5000/api/users', {
            headers: { 'x-user-id': user.id }
        })
            .then(res => res.json())
            .then(data => setUsers(Array.isArray(data) ? data : []))
            .catch(() => {});
    }, [user]);

    const handleRoleChange = async (userId, newRole) => {
        const res = await fetch(`http://localhost:5000/api/users/${userId}/role`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'x-user-id': user.id
            },
            body: JSON.stringify({ role: newRole })
        });
        const updated = await res.json();
        if (res.ok) {
            setUsers(prev => prev.map(u => u._id === userId ? updated : u));
        }
    };

    if (!user || user.role !== 'admin') {
        return <div className="books_container"><p>Access denied. Admin only.</p></div>;
    }

    return (
        <div className="books_container">
            <h2 style={{ marginBottom: '20px' }}>Users Management</h2>
            <div className="table_wrapper">
                <table className="timestamps_table">
                    <thead>
                        <tr>
                            <th>Username</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Registered ({userTZ})</th>
                            <th>Registered (UTC)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(u => (
                            <tr key={u._id}>
                                <td>{u.username}</td>
                                <td>{u.email}</td>
                                <td>
                                    <select value={u.role} onChange={(e) => handleRoleChange(u._id, e.target.value)}>
                                        <option value="user">user</option>
                                        <option value="manager">manager</option>
                                        <option value="admin">admin</option>
                                    </select>
                                </td>
                                <td>{new Date(u.createdAt).toLocaleString()}</td>
                                <td>{new Date(u.createdAt).toUTCString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}