const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const User = require('../models/User');
const admin = require('firebase-admin');

const router = express.Router();

// Register route
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Create new user
    const user = new User({
      username,
      email,
      password
    });

    await user.save();

    // Create JWT token
    const token = jwt.sign(
      { id: user._id, email: user.email },
      process.env.JWT_SECRET || 'yourjwtsecret',
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// Login route
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email and include password
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Create JWT token
    const token = jwt.sign(
      { id: user._id, email: user.email },
      process.env.JWT_SECRET || 'yourjwtsecret',
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// Google OAuth routes
router.get('/google', (req, res, next) => {
  console.log('Hitting /google route');
  passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
});

router.get('/google/callback',
  (req, res, next) => {
    console.log('Hitting /google/callback route');
    next();
  },
  passport.authenticate('google', { failureRedirect: '/login', session: false }),
  (req, res) => {
    console.log('Google callback successful, user:', req.user._id);
    // Successful authentication
    const user = req.user;

    // Create JWT token
    const token = jwt.sign(
      { id: user._id, email: user.email },
      process.env.JWT_SECRET || 'yourjwtsecret',
      { expiresIn: '24h' }
    );

    // Redirect to frontend with token
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/login?token=${token}`);
  }
);

// Get current user (for token validation)
router.get('/me', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'yourjwtsecret');
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ message: 'Token invalid' });
    }

    res.json(user);
  } catch (error) {
    console.error('Token validation error:', error);
    res.status(401).json({ message: 'Token invalid' });
  }
});

// Validate token endpoint
router.get('/validate-token', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'yourjwtsecret');
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ message: 'Token invalid' });
    }

    res.json(user);
  } catch (error) {
    console.error('Token validation error:', error);
    res.status(401).json({ message: 'Token validation failed' });
  }
});

// Firebase token verification endpoint
router.post('/verify-firebase-token', async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({ message: 'No ID token provided' });
    }

    // For now, we'll decode the token without verification
    // WARNING: This is not secure for production - you need Firebase Admin SDK
    const parts = idToken.split('.');
    if (parts.length !== 3) {
      return res.status(401).json({ message: 'Invalid Firebase ID token format' });
    }

    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      const firebaseUid = payload.sub;
      const email = payload.email;

      if (!firebaseUid || !email) {
        return res.status(401).json({ message: 'Invalid token payload' });
      }

      // Find or create user in MongoDB
      let user = await User.findOne({ $or: [{ firebaseUid }, { email }] });

      if (!user) {
        // Create new user from Firebase data
        user = new User({
          firebaseUid,
          email,
          username: `user_${firebaseUid.slice(-6)}`,
          role: 'employee',
          isEmailVerified: payload.email_verified || true,
          profile: {
            firstName: payload.name?.split(' ')[0] || '',
            lastName: payload.name?.split(' ').slice(1).join(' ') || '',
            email: email,
            profilePhoto: payload.picture || ''
          }
        });

        await user.save();
      } else if (!user.firebaseUid) {
        // Link existing user to Firebase account
        user.firebaseUid = firebaseUid;
        if (!user.profile) user.profile = {};
        if (!user.profile.profilePhoto && payload.picture) {
          user.profile.profilePhoto = payload.picture;
        }
        await user.save();
      }

      // Update last login
      user.lastLogin = new Date();
      await user.save();

      res.json({
        message: 'Firebase token verified successfully',
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
          profile: user.profile
        }
      });
    } catch (parseError) {
      return res.status(401).json({ message: 'Failed to decode Firebase token' });
    }
  } catch (error) {
    console.error('Firebase token verification error:', error);
    res.status(500).json({ message: 'Server error during token verification' });
  }
});

// Register with Firebase endpoint
router.post('/register-with-firebase', async (req, res) => {
  try {
    const { username, email, password, role, firebaseUid, idToken } = req.body;

    if (!firebaseUid || !idToken) {
      return res.status(400).json({ message: 'Firebase credentials required' });
    }

    // For now, decode the token without verification
    // WARNING: This is not secure for production - you need Firebase Admin SDK
    const parts = idToken.split('.');
    if (parts.length !== 3) {
      return res.status(401).json({ message: 'Invalid Firebase ID token format' });
    }

    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());

      if (payload.sub !== firebaseUid) {
        return res.status(401).json({ message: 'Firebase UID mismatch' });
      }

      // Check if user already exists
      const existingUser = await User.findOne({ $or: [{ email }, { firebaseUid }] });
      if (existingUser) {
        return res.status(400).json({ message: 'User already exists' });
      }

      // Create new user
      const user = new User({
        firebaseUid,
        username,
        email,
        role: role || 'employee',
        isEmailVerified: payload.email_verified || true,
        profile: {
          firstName: payload.name?.split(' ')[0] || '',
          lastName: payload.name?.split(' ').slice(1).join(' ') || '',
          email: email,
          profilePhoto: payload.picture || ''
        }
      });

      await user.save();

      res.status(201).json({
        message: 'User created successfully with Firebase',
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
          profile: user.profile
        }
      });
    } catch (parseError) {
      return res.status(401).json({ message: 'Failed to decode Firebase token' });
    }
  } catch (error) {
    console.error('Firebase registration error:', error);
    res.status(500).json({ message: 'Server error during Firebase registration' });
  }
});

module.exports = router;
