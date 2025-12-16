// routes/auth.js - CORRECTED VERSION
const express = require('express');
const router = express.Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Helper function to create initial users
const createInitialUser = async () => {
  try {
    // Check if any users exist
    const userCount = await User.countDocuments();
    
    if (userCount === 0) {
      console.log('📝 No users found. Creating default users...');
      
      const defaultUsers = [
        {
          name: 'Admin User',
          email: 'admin@retail.com',
          password: await bcrypt.hash('password123', 10),
          role: 'admin'
        },
        {
          name: 'Staff User',
          email: 'staff@retail.com',
          password: await bcrypt.hash('password123', 10),
          role: 'staff'
        },
        {
          name: 'Test User',
          email: 'test@retail.com',
          password: await bcrypt.hash('password123', 10),
          role: 'staff'
        }
      ];
      
      for (const userData of defaultUsers) {
        await User.create(userData);
        console.log(`✅ Created user: ${userData.email}`);
      }
      
      console.log('✅ Default users created successfully');
    } else {
      console.log(`✅ Found ${userCount} existing users`);
    }
  } catch (error) {
    console.error('❌ Error creating default users:', error);
  }
};

// Call this function when server starts
router.post('/init-users', async (req, res) => {
  await createInitialUser();
  res.json({ success: true, message: 'Users initialized' });
});

// Register route
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, phone, address } = req.body;
    
    console.log('Registration attempt:', { name, email, role });
    
    // Basic validation
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password'
      });
    }
    
    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address'
      });
    }
    
    // Password validation
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }
    
    // Create new user (model will hash password)
    const newUser = await User.create({
      name,
      email,
      password,
      role: role || 'staff',
      phone: phone || '',
      address: address || ''
    });

    // Generate JWT token
    const token = jwt.sign(
      { userId: newUser._id, role: newUser.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );
    
    console.log('User registered successfully:', newUser.email);
    
    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        phone: newUser.phone,
        address: newUser.address
      },
      token
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during registration'
    });
  }
});

// Login route - FIXED
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('🔑 Login attempt for:', email);

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password required'
      });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Create token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    // Remove password from response
    const userResponse = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone || '',
      address: user.address || ''
    };

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: userResponse
    });

  } catch (error) {
    console.error('💥 Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
});

// Get all users (for debugging)
router.get('/users', async (req, res) => {
  try {
    const users = await User.find({}, '-password');
    res.json({
      success: true,
      users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// Debug users endpoint
router.get('/debug-users', async (req, res) => {
  try {
    const users = await User.find({});
    
    console.log('🔍 DEBUG: All users in database:');
    users.forEach(user => {
      console.log(`  - ${user.email} (${user.name}) - Role: ${user.role}`);
    });
    
    res.json({
      success: true,
      count: users.length,
      users: users.map(user => ({
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        hasPassword: !!user.password,
        passwordLength: user.password ? user.password.length : 0
      }))
    });
  } catch (error) {
    console.error('DEBUG error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Test registration for debugging
router.post('/test-register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    
    console.log('🧪 Test registration for:', email);
    
    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.json({
        success: false,
        message: 'User already exists',
        user: existingUser.email
      });
    }
    
    // Create user
    const user = await User.create({
      name: name || 'Test User',
      email,
      password: password || 'password123',
      role: role || 'staff'
    });
    
    console.log('✅ Test user created:', user.email);
    
    res.json({
      success: true,
      message: 'User created for testing',
      user: {
        email: user.email,
        password: password || 'password123',
        role: user.role
      },
      note: 'Now try logging in with these credentials'
    });
    
  } catch (error) {
    console.error('Test registration error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Test route
router.get('/test', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Auth API is working!'
  });
});

module.exports = router;