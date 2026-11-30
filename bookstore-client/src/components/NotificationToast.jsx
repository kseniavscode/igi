import React, { useEffect } from 'react';

const NotificationToast = ({ notification, onClose, duration = 3500 }) => {
    useEffect(() => {
        if (!notification) return;
        const timer = setTimeout(() => {
            onClose();
        }, duration);
        return () => clearTimeout(timer);
    }, [notification, duration, onClose]);

    if (!notification) return null;

    return (
        <div className={`toast_banner toast_${notification.type || 'success'}`}>
            <span>{notification.message}</span>
            <button type="button" className="toast_close" onClick={onClose}>×</button>
        </div>
    );
};

export default NotificationToast;