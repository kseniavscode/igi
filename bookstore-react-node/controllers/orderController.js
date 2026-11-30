const Order = require('../models/Order');
const Book = require('../models/Book');

const createOrder = async (req, res) => {
    try {
        const { items } = req.body;
        if (!items || items.length === 0) {
            return res.status(400).json({ message: 'Order must contain at least one item' });
        }

        const bookDocs = await Promise.all(
            items.map(item => Book.findById(item.book))
        );

        let totalAmount = 0;
        const verifiedItems = [];

        for (let i = 0; i < items.length; i++) {
            const book = bookDocs[i];
            const qty = Number(items[i].quantity);
            if (!book) return res.status(404).json({ message: 'One of the books was not found' });
            if (book.stock < qty) {
                return res.status(400).json({ message: `Not enough stock for "${book.title}" (available: ${book.stock})` });
            }
            totalAmount += book.price * qty;
            verifiedItems.push({ book: book._id, quantity: qty, price: book.price });
        }

        const newOrder = await Order.create({
            user: req.user._id,
            items: verifiedItems,
            totalAmount: Number(totalAmount.toFixed(2)),
            status: 'pending'
        });

        await Promise.all(
            verifiedItems.map(item =>
                Book.findByIdAndUpdate(item.book, { $inc: { stock: -item.quantity } })
            )
        );

        const populatedOrder = await Order.findById(newOrder._id)
            .populate('user', 'username email')
            .populate('items.book', 'title price');

        res.status(201).json(populatedOrder);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const getOrders = async (req, res) => {
    try {
        let query = {};
        if (req.query.mine === 'true' || req.user.role === 'user') {
            query = { user: req.user._id };
        } else if (req.query.userId) {
            query = { user: req.query.userId };
        }

        const orders = await Order.find(query)
            .sort({ createdAt: -1 })
            .populate('user', 'username email')
            .populate('items.book', 'title price');
        res.json(orders);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateOrderStatus = async (req, res) => {
    try {
        const { status, cancellationReason, isPaid } = req.body;
        const existingOrder = await Order.findById(req.params.id);
        if (!existingOrder) return res.status(404).json({ message: 'Order not found' });

        if (req.user.role === 'user' && String(existingOrder.user) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        let updateData = {};
        if (status) updateData.status = status;
        if (cancellationReason) updateData.cancellationReason = cancellationReason;
        if (isPaid !== undefined) {
            updateData.isPaid = isPaid;
            if (isPaid) updateData.paidAt = new Date();
        }

        const updatedOrder = await Order.findByIdAndUpdate(req.params.id, updateData, {
            new: true,
            runValidators: true
        })
            .populate('user', 'username email')
            .populate('items.book', 'title price');

        res.json(updatedOrder);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = { createOrder, getOrders, updateOrderStatus };