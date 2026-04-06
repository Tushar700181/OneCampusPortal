const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { collections } = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/authUtils');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs'); // Added bcrypt for faculty stub activation

// Helper to determine if a signup should update a stub or create new
async function handleFacultySignup(usersCollection, signupData) {
    const existingStub = await usersCollection.findOne({ 
        email: signupData.email.toLowerCase(), 
        role: 'faculty',
        password: { $exists: false } // Check for accounts without a password
    });

    if (existingStub) {
        // Update the stub with full details and password
        // Porting Note: We prioritize data already in the stub (from legacy seed) if not changed
        const hashedPassword = await bcrypt.hash(signupData.password, 10);
        await usersCollection.updateOne(
            { _id: existingStub._id },
            { 
                $set: { 
                    password: hashedPassword,
                    fullName: signupData.fullName || existingStub.fullName,
                    idNumber: signupData.idNumber || existingStub.idNumber,
                    dob: signupData.dob ? new Date(signupData.dob) : existingStub.dob,
                    phone: signupData.phone || existingStub.phone,
                    gender: signupData.gender || existingStub.gender,
                    address: signupData.address || existingStub.address,
                    department: signupData.department || existingStub.department,
                    cadre: signupData.cadre || existingStub.cadre || existingStub.designation,
                    focusAreas: signupData.focusAreas || existingStub.focusAreas,
                    createdAt: signupData.joiningDate ? new Date(signupData.joiningDate) : (existingStub.createdAt || new Date()),
                    isActivated: true,
                    updatedAt: new Date()
                } 
            }
        );
        return { success: true, message: 'Verified faculty account activated!' };
    }
    return null; // Not a stub, proceed with normal signup logic
}

// GET /api/auth/faculty-prefill - Fetch pre-seeded details for enrollment
router.get('/faculty-prefill', async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ success: false, message: 'Email required' });

        const user = await collections.users().findOne({ 
            email: email.toLowerCase(), 
            role: 'faculty' 
        });

        if (!user) {
            return res.status(404).json({ success: false, message: 'Faculty record not found' });
        }

        // Return details for pre-filling (excluding sensitive info)
        const { password, ...details } = user;
        res.json({ success: true, details });
    } catch (err) {
        console.error('Prefill error:', err);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../public/uploads/profiles');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Config
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|webp/;
        const mimetypes = /image\/jpeg|image\/jpg|image\/png|image\/webp/;
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = mimetypes.test(file.mimetype);
        if (mimetype && extname) return cb(null, true);
        cb(new Error('Only images (jpg, png, webp) are allowed'));
    }
});

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
    try {
        const { fullName, idNumber, dob, phone, email, gender, address, role,
            roomNo, hostelName, graduationYear, department, branch, semester,
            cadre, focusAreas, position, password, confirmPassword, signUpKey } = req.body;

        const usersCollection = collections.users();

        // Role verification for Faculty and Admin
        if (role === 'faculty') {
            if (signUpKey !== process.env.FACULTY_SIGNUP_KEY) {
                return res.status(401).json({ success: false, message: 'Invalid Faculty Verification Key' });
            }
        } else if (role === 'admin') {
            if (signUpKey !== process.env.ADMIN_SIGNUP_KEY) {
                return res.status(401).json({ success: false, message: 'Invalid Admin Verification Key' });
            }
        } else if (role === 'tpo') {
            if (signUpKey !== (process.env.TPO_SIGNUP_KEY || 'tpo123')) {
                return res.status(401).json({ success: false, message: 'Invalid TPO Verification Key' });
            }
        }

        // Check passwords match
        if (password !== confirmPassword) {
            return res.status(400).json({ success: false, message: 'Passwords do not match' });
        }

        // Check if user already exists
        const existingUser = await usersCollection.findOne({
            $or: [
                { email: email.toLowerCase().trim() },
                { idNumber }
            ]
        });

        if (existingUser) {
            // If it's a faculty stub (no password), we allow "signup" to activate it
            if (existingUser.role === 'faculty' && !existingUser.password) {
                const activationResult = await handleFacultySignup(usersCollection, {
                    email, password, fullName, idNumber, dob, phone, gender, address,
                    department, cadre, focusAreas, joiningDate: req.body.joiningDate
                });
                if (activationResult) return res.json(activationResult);
            }
            // Original logic for existing user (if not a faculty stub or if stub activation failed)
            const field = existingUser.email === email.toLowerCase().trim() ? 'Email' : 'ID Number';
            return res.status(400).json({ success: false, message: `${field} is already registered` });
        }

        // Hash password manually (since we don't have Mongoose pre-save hooks)
        const hashedPassword = await hashPassword(password);

        // Create new user object
        const newUser = {
            fullName,
            idNumber,
            dob: new Date(dob),
            phone,
            email: email.toLowerCase().trim(),
            gender,
            address,
            role: role || 'student',
            roomNo,
            hostelName,
            graduationYear: graduationYear ? Number(graduationYear) : null,
            department,
            branch,
            semester,
            cadre,
            focusAreas,
            position,
            password: hashedPassword,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        await usersCollection.insertOne(newUser);

        res.status(201).json({ success: true, message: 'Account created successfully!' });

    } catch (err) {
        console.error('Signup error:', err.message);
        res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const usersCollection = collections.users();

        // Find user by email
        const user = await usersCollection.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        // Compare password manually
        const isMatch = await comparePassword(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        // BLOCK vendors from using this login page
        if (user.role === 'cafe') {
            return res.status(401).json({
                success: false,
                message: 'Vendor accounts must use the Cafe Owner Login portal.'
            });
        }

        res.json({
            success: true,
            message: 'Login successful!',
            redirectUrl: '/landing/index.html',
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                department: user.department,
                phone: user.phone || ''
            }
        });

    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
});

// GET /api/auth/profile/:id
router.get('/profile/:id', async (req, res) => {
    try {
        const id = req.params.id;

        // Basic check for MongoDB ObjectId format
        if (!id || id.length !== 24 || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ success: false, message: 'Invalid User ID format' });
        }

        const usersCollection = collections.users();
        const user = await usersCollection.findOne(
            { _id: new ObjectId(id) },
            { projection: { password: 0 } }
        );

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, user });
    } catch (err) {
        console.error('Profile fetch error:', err);
        res.status(500).json({ success: false, message: 'Server error fetching profile' });
    }
});

// GET /api/auth/faculty-prefill?email=...
router.get('/faculty-prefill', async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ success: false, message: 'Email required' });

        const usersCollection = collections.users();
        const user = await usersCollection.findOne({ 
            email: email.toLowerCase(), 
            role: 'faculty',
            password: { $exists: false } 
        });

        if (!user) {
            return res.status(404).json({ success: false, message: 'No pre-verified faculty found' });
        }

        // Return core details for pre-filling
        res.json({ 
            success: true, 
            details: {
                fullName: user.fullName || '',
                idNumber: user.idNumber || '',
                department: user.department || '',
                focusAreas: user.focusAreas || '',
                cadre: user.designation || user.cadre || '',
                dob: user.dob || '',
                phone: user.phone || '',
                gender: user.gender || '',
                address: user.address || ''
            }
        });
    } catch (err) {
        console.error('Prefill error:', err);
        res.status(500).json({ success: false, message: 'Server error check' });
    }
});

// POST /api/auth/profile/upload
router.post('/profile/upload', upload.single('profilePic'), async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ success: false, message: 'User ID is required' });
        }

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        const profilePicPath = `/uploads/profiles/${req.file.filename}`;
        const usersCollection = collections.users();

        await usersCollection.updateOne(
            { _id: new ObjectId(userId) },
            { $set: { profilePic: profilePicPath, updatedAt: new Date() } }
        );

        res.json({ 
            success: true, 
            message: 'Profile picture updated', 
            profilePic: profilePicPath 
        });

    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ success: false, message: err.message || 'Error uploading file' });
    }
});

// PATCH /api/auth/locations/active
router.patch('/locations/active', async (req, res) => {
    try {
        const { userId, locationId } = req.body;

        if (!userId || userId.length !== 24 || !/^[0-9a-fA-F]{24}$/.test(userId)) {
            return res.status(400).json({ success: false, message: 'Invalid User ID format' });
        }

        const usersCollection = collections.users();

        // If locationId is 'primary', we unset activeLocationId or set it to a special value.
        // Let's just set activeLocationId to the string 'primary' or the specific ID.
        const result = await usersCollection.updateOne(
            { _id: new ObjectId(userId) },
            { $set: { activeLocationId: locationId } }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, message: 'Active location updated successfully' });
    } catch (err) {
        console.error('Set active location error:', err);
        res.status(500).json({ success: false, message: 'Server error: ' + err.message });
    }
});

// PATCH /api/auth/locations/:id
router.patch('/locations/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const { label, address } = req.body;

        if (!id || id.length !== 24 || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ success: false, message: 'Invalid User ID format' });
        }

        if (!label || !address) {
            return res.status(400).json({ success: false, message: 'Label and address are required' });
        }

        const usersCollection = collections.users();
        const user = await usersCollection.findOne({ _id: new ObjectId(id) });

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Initialize savedLocations if it doesn't exist
        const savedLocations = user.savedLocations || [];

        // LIMIT: 3 saved locations
        if (savedLocations.length >= 3) {
            return res.status(400).json({ success: false, message: 'Maximum of 3 saved locations reached' });
        }

        // Add new location
        const newLocation = { label, address, id: Date.now().toString() };

        await usersCollection.updateOne(
            { _id: new ObjectId(id) },
            { $push: { savedLocations: newLocation } }
        );

        res.json({ success: true, message: 'Location added successfully', location: newLocation });
    } catch (err) {
        console.error('Add location error:', err);
        res.status(500).json({ success: false, message: 'Server error: ' + err.message });
    }
});

// DELETE /api/auth/locations/:userId/:locationId
router.delete('/locations/:userId/:locationId', async (req, res) => {
    try {
        const { userId, locationId } = req.params;

        if (!userId || userId.length !== 24 || !/^[0-9a-fA-F]{24}$/.test(userId)) {
            return res.status(400).json({ success: false, message: 'Invalid User ID format' });
        }

        const usersCollection = collections.users();

        const result = await usersCollection.updateOne(
            { _id: new ObjectId(userId) },
            { $pull: { savedLocations: { id: locationId } } }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, message: 'Location removed successfully' });
    } catch (err) {
        console.error('Delete location error:', err);
        res.status(500).json({ success: false, message: 'Server error: ' + err.message });
    }
});




// POST /api/auth/favorites/toggle
router.post('/favorites/toggle', async (req, res) => {
    try {
        const { userId, itemId } = req.body;

        if (!userId || !itemId) {
            return res.status(400).json({ success: false, message: 'Missing userId or itemId' });
        }

        const usersCollection = collections.users();
        const user = await usersCollection.findOne({ _id: new ObjectId(userId) });

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const favorites = user.favorites || [];
        const index = favorites.indexOf(itemId);

        let update;
        if (index > -1) {
            // Remove from favorites
            update = { $pull: { favorites: itemId } };
        } else {
            // Add to favorites
            update = { $push: { favorites: itemId } };
        }

        await usersCollection.updateOne({ _id: new ObjectId(userId) }, update);

        res.json({
            success: true,
            isFavorite: index === -1,
            message: index === -1 ? 'Added to favorites' : 'Removed from favorites'
        });
    } catch (err) {
        console.error('Toggle favorite error:', err);
        res.status(500).json({ success: false, message: 'Server error toggling favorite' });
    }
});

// GET /api/auth/favorites/:userId
router.get('/favorites/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;
        const usersCollection = collections.users();
        const menusCollection = collections.menus();

        const user = await usersCollection.findOne({ _id: new ObjectId(userId) });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const favoriteIds = (user.favorites || []).map(id => {
            try { return new ObjectId(id); } catch (e) { return null; }
        }).filter(id => id !== null);

        const favoriteItems = await menusCollection.find({ _id: { $in: favoriteIds } }).toArray();

        res.json({ success: true, favorites: favoriteItems });
    } catch (err) {
        console.error('Get favorites error:', err);
        res.status(500).json({ success: false, message: 'Server error fetching favorites' });
    }
});

// GET /api/auth/faculty - Get all faculty members
router.get('/faculty', async (req, res) => {
    try {
        const usersCollection = collections.users();
        const faculty = await usersCollection.find({ role: 'faculty' }).toArray();
        res.json({ success: true, faculty });
    } catch (err) {
        console.error('Fetch faculty error:', err);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

module.exports = router;
