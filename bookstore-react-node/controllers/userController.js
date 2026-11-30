const User = require('../models/User');
const bcrypt = require('bcryptjs');

const registerUser = async (req, res) => {
    try {
        const { username, email, password } = req.body;
        if (!password || password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters long' });
        }
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = await User.create({
            username,
            email,
            password: hashedPassword,
            role: 'user'
        });

        res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: newUser._id,
                username: newUser.username,
                email: newUser.email,
                role: newUser.role
            }
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const loginUser = async (req, res) => {
    try {
        let { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }
        email = email.toLowerCase().trim();
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: `User with email "${email}" not found` });
        }

        let isMatch = false;
        if (user.password.startsWith('$2')) {
            isMatch = await bcrypt.compare(password, user.password);
        } else {
            isMatch = (password === user.password);
        }
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid password' });
        }

        res.json({
            message: 'Login successful',
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const googleLogin = async (req, res) => {
    try {
        const { credential, email, name } = req.body;
        let googleEmail = email;
        let googleName = name;

        if (credential) {
            const gRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
            const gData = await gRes.json();
            if (!gRes.ok || !gData.email) {
                return res.status(401).json({ message: 'Invalid Google token' });
            }
            googleEmail = gData.email;
            googleName = gData.name || googleEmail.split('@')[0];
        }

        if (!googleEmail) {
            return res.status(400).json({ message: 'Google email is required' });
        }

        googleEmail = googleEmail.toLowerCase().trim();
        let user = await User.findOne({ email: googleEmail });

        if (!user) {
            const salt = await bcrypt.genSalt(10);
            const randomPass = await bcrypt.hash(Math.random().toString(36).slice(-12), salt);
            const cleanName = (googleName || 'google_user').replace(/\s+/g, '_').slice(0, 22) + '_' + Math.floor(Math.random() * 100);
            user = await User.create({
                username: cleanName,
                email: googleEmail,
                password: randomPass,
                role: 'user'
            });
        }

        res.json({
            message: 'Google login successful',
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getAllUsers = async (req, res) => {
    try {
        const users = await User.find().select('-password').sort({ createdAt: -1 });
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateUserRole = async (req, res) => {
    try {
        const { role } = req.body;
        const updated = await User.findByIdAndUpdate(
            req.params.id,
            { role },
            { new: true, runValidators: true }
        ).select('-password');
        if (!updated) return res.status(404).json({ message: 'User not found' });
        res.json(updated);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = { registerUser, loginUser, googleLogin, getAllUsers, updateUserRole };