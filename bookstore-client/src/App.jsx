import React, { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider, CartContext } from './context/CartContext';
import Header from './components/Header';
import NotificationToast from './components/NotificationToast';
import BookList from './components/BookList';
import BookDetail from './pages/BookDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import AddBook from './pages/AddBook';
import Cart from './pages/Cart';
import Orders from './pages/Orders';
import AiAssistant from './pages/AiAssistant';
import Wishlist from './pages/Wishlist';
import Collections from './pages/Collections';
import BookClub from './pages/BookClub';
import Users from './pages/Users';
import './App.css';

function AppLayout() {
    const { notification, setNotification } = useContext(CartContext);

    return (
        <div className="App">
            <Header />
            <NotificationToast notification={notification} onClose={() => setNotification(null)} />
            <main className="main_content">
                <Routes>
                    <Route path="/" element={<BookList />} />
                    <Route path="/book/:id" element={<BookDetail />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/manage-orders" element={<Orders />} />
                    <Route path="/add-book" element={<AddBook />} />
                    <Route path="/ai-assistant" element={<AiAssistant />} />
                    <Route path="/wishlist" element={<Wishlist />} />
                    <Route path="/collections" element={<Collections />} />
                    <Route path="/book-club" element={<BookClub />} />
                    <Route path="/users" element={<Users />} />
                </Routes>
            </main>
        </div>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <CartProvider>
                <Router>
                    <AppLayout />
                </Router>
            </CartProvider>
        </AuthProvider>
    );
}