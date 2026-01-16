const express = require('express');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get user profile
router.get('/profile/:id', async (req, res) => {
  try {
    console.log('Fetching profile for user:', req.params.id);
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ message: error.message });
  }
});

// Update user profile
router.put('/profile/:id', async (req, res) => {
  try {
    console.log('Updating profile for user:', req.params.id);
    console.log('Profile data:', req.body.profile);
    
    // Validate required fields
    const profileData = req.body.profile;
    if (!profileData.firstName || !profileData.lastName) {
      return res.status(400).json({ message: "First name and last name are required" });
    }
    
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { profile: profileData } },
      { new: true, runValidators: true }
    );
    
    if (!user) {
      console.log('User not found:', req.params.id);
      return res.status(404).json({ message: "User not found" });
    }
    
    console.log('Profile updated successfully');
    res.json(user);
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
