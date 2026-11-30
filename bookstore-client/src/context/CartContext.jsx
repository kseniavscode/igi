import React, { createContext, useReducer, useState, useEffect, useContext } from 'react';
import { AuthContext } from './AuthContext';

export const CartContext = createContext();

const safeParse = (key, fallback) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
        return fallback;
    }
};

function cartReducer(state, action) {
    switch (action.type) {
        case 'ADD_ITEM': {
            const existing = state.find(item => item._id === action.payload._id);
            if (existing) {
                return state.map(item =>
                    item._id === action.payload._id
                        ? { ...item, quantity: Math.min(item.stock || 99, item.quantity + 1) }
                        : item
                );
            }
            return [...state, { ...action.payload, quantity: 1 }];
        }
        case 'UPDATE_QTY':
            return state.map(item =>
                item._id === action.payload.id
                    ? { ...item, quantity: Math.max(1, action.payload.qty) }
                    : item
            );
        case 'REMOVE_ITEM':
            return state.filter(item => item._id !== action.payload);
        case 'CLEAR_CART':
            return [];
        default:
            return state;
    }
}

export function CartProvider({ children }) {
    const auth = useContext(AuthContext);
    const user = auth?.user || null;
    const clubStorageKey = `bookstore_club_${user ? user.id : 'guest'}`;

    const [cart, dispatch] = useReducer(cartReducer, [], () => safeParse('bookstore_cart', []));
    const [wishlist, setWishlist] = useState(() => safeParse('bookstore_wishlist_books', []));
    const [collections, setCollections] = useState(() =>
        safeParse('bookstore_collections', [{ id: 'favorites', name: 'Favorites', books: [] }])
    );
    const [quotes, setQuotes] = useState(() => safeParse('bookstore_quotes', []));
    const [clubMemberships, setClubMemberships] = useState(() => safeParse(clubStorageKey, []));
    const [notification, setNotification] = useState(null);

    const [secondsLeft, setSecondsLeft] = useState(() => {
        const savedEnd = localStorage.getItem('cart_reservation_end');
        if (savedEnd) {
            const diff = Math.floor((Number(savedEnd) - Date.now()) / 1000);
            return diff > 0 ? diff : 0;
        }
        return 0;
    });

    // Подгружаем клубы текущего пользователя при смене аккаунта
    useEffect(() => {
        setClubMemberships(safeParse(`bookstore_club_${user ? user.id : 'guest'}`, []));
    }, [user]);

    useEffect(() => {
        localStorage.setItem('bookstore_cart', JSON.stringify(cart));
        if (cart.length > 0 && !localStorage.getItem('cart_reservation_end')) {
            const endTime = Date.now() + 15 * 60 * 1000;
            localStorage.setItem('cart_reservation_end', String(endTime));
            setSecondsLeft(15 * 60);
        } else if (cart.length === 0) {
            localStorage.removeItem('cart_reservation_end');
            setSecondsLeft(0);
        }
    }, [cart]);

    useEffect(() => {
        if (secondsLeft <= 0) return;
        const timerId = setTimeout(() => {
            const savedEnd = Number(localStorage.getItem('cart_reservation_end') || 0);
            const diff = Math.floor((savedEnd - Date.now()) / 1000);
            if (diff <= 0) {
                dispatch({ type: 'CLEAR_CART' });
                showNotification('Draft cart reservation expired.', 'warning');
                setSecondsLeft(0);
            } else {
                setSecondsLeft(diff);
            }
        }, 1000);
        return () => clearTimeout(timerId);
    }, [secondsLeft]);

    const showNotification = (message, type = 'success') => {
        setNotification({ message, type, id: Date.now() });
    };

    const addToCart = (book) => {
        dispatch({ type: 'ADD_ITEM', payload: book });
        showNotification(`"${book.title}" added to your current draft order!`);
    };

    const updateQty = (id, qty) => dispatch({ type: 'UPDATE_QTY', payload: { id, qty } });
    const removeFromCart = (id) => dispatch({ type: 'REMOVE_ITEM', payload: id });
    const clearCart = () => dispatch({ type: 'CLEAR_CART' });

    const handleWishlist = (book) => {
        setWishlist(prev => {
            const exists = prev.some(b => b._id === book._id);
            const next = exists ? prev.filter(b => b._id !== book._id) : [book, ...prev];
            localStorage.setItem('bookstore_wishlist_books', JSON.stringify(next));
            showNotification(exists ? `Removed "${book.title}" from Wishlist` : `"${book.title}" saved to Wishlist!`);
            return next;
        });
    };

    const isInWishlist = (bookId) => wishlist.some(b => b._id === bookId);

    const createCollection = (name) => {
        const clean = name.trim();
        if (!clean) return;
        const newCol = { id: `col_${Date.now()}`, name: clean, books: [] };
        setCollections(prev => {
            const next = [...prev, newCol];
            localStorage.setItem('bookstore_collections', JSON.stringify(next));
            return next;
        });
        showNotification(`Collection "${clean}" created!`);
    };

    const handleCollection = (book, collectionId = 'favorites') => {
        setCollections(prev => {
            const next = prev.map(col => {
                if (col.id !== collectionId && !(collectionId === 'favorites' && col === prev[0])) return col;
                if (col.books.some(b => b._id === book._id)) {
                    showNotification(`"${book.title}" is already in "${col.name}"`, 'warning');
                    return col;
                }
                showNotification(`"${book.title}" added to "${col.name}" collection!`);
                return { ...col, books: [book, ...col.books] };
            });
            localStorage.setItem('bookstore_collections', JSON.stringify(next));
            return next;
        });
    };

    const removeFromCollection = (collectionId, bookId) => {
        setCollections(prev => {
            const next = prev.map(col =>
                col.id === collectionId
                    ? { ...col, books: col.books.filter(b => b._id !== bookId) }
                    : col
            );
            localStorage.setItem('bookstore_collections', JSON.stringify(next));
            return next;
        });
        showNotification('Removed book from collection.');
    };

    const handleQuoteShare = (bookTitle, quoteText) => {
        const text = quoteText || `${bookTitle} — recommended read at BookStore`;
        if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
        const entry = { id: Date.now(), bookTitle, quote: text, createdAt: new Date().toISOString() };
        setQuotes(prev => {
            const next = [entry, ...prev].slice(0, 30);
            localStorage.setItem('bookstore_quotes', JSON.stringify(next));
            return next;
        });
        showNotification('Quote shared & saved to Book Club!');
    };

    const handleBookClub = (book) => {
        setClubMemberships(prev => {
            const exists = prev.some(b => b._id === book._id);
            const next = exists ? prev : [book, ...prev];
            localStorage.setItem(clubStorageKey, JSON.stringify(next));
            showNotification(exists ? `Already in "${book.title}" Book Club!` : `Joined "${book.title}" Book Club!`);
            return next;
        });
    };

    return (
        <CartContext.Provider value={{
            cart,
            addToCart,
            updateQty,
            removeFromCart,
            clearCart,
            secondsLeft,
            wishlist,
            handleWishlist,
            isInWishlist,
            collections,
            createCollection,
            handleCollection,
            removeFromCollection,
            quotes,
            handleQuoteShare,
            clubMemberships,
            handleBookClub,
            notification,
            setNotification,
            showNotification
        }}>
            {children}
        </CartContext.Provider>
    );
}