// server.js

// ------------------- 1. IMPORTS -------------------
const express = require('express');
const cors = require('cors');
require('dotenv').config(); // Load environment variables from .env
// Note: connectDB is now an async function that establishes the connection
const connectDB = require('./config/db'); 


// Add this with your other route imports


// Add this with your other route registrations

const app = express();
// ... other imports

// Import your user/staff router
const staffRouter = require('./routes/staff'); // or user.js

// Change the mount path to match the frontend expectation
// The request is '/api/users?role=staff'
app.use('/api/staff', staffRouter);
// Allow requests from your React frontend
const allowedOrigins = ['http://localhost:3000']; 
const corsOptions = {
    // Allows requests only from your React app
    origin: 'http://localhost:3000', 
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
};

// APPLY CORS MIDDLEWARE
app.use(cors(corsOptions));

app.use(express.json());

// ⭐ REMOVED connectDB() from here. It must be awaited before starting the server.

// ------------------- 4. ROUTER IMPORTS & MOUNTING -------------------

// Imports
const authRoutes = require('./routes/auth');
const attendanceRoutes = require('./routes/attendance');
const productRoutes = require('./routes/products');
const salesRoutes = require('./routes/sales'); // Ensure this is imported once
const reportsRoutes = require('./routes/reports'); 
const loanRoutes = require('./routes/loans'); // Ensure this is imported once
const salaryRoutes = require('./routes/salaryRoutes');

app.use('/api/salaries', salaryRoutes);


// Mounting
app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', salesRoutes); // Use the imported variable
app.use('/api/loans', loanRoutes);  // Use the imported variable
app.use('/api/reports', reportsRoutes); 

// ------------------- 5. HEALTH CHECK -------------------
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Backend server is running and healthy!' });
});

// ------------------- 6. ERROR HANDLING -------------------
// 404 handler
app.use((req, res, next) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Server error', error: err.message });
});

app.use('/api/reports', reportsRoutes);

// ------------------- 7. ASYNC SERVER START -------------------
const PORT = process.env.PORT || 5001;

const startServer = async () => {
    try {
        // ⭐ CRITICAL FIX: AWAIT the database connection
        // The server will pause here until MongoDB is ready.
        await connectDB();
        
        // ⭐ Start the server ONLY after the database connection is successful
        app.listen(PORT, () => {
            console.log(`🚀 Server is running on port ${PORT}`);
            console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
        });

    } catch (error) {
        // Log the error from connectDB and exit the process gracefully
        console.error('🔥 FATAL ERROR: Server failed to start due to database connection issue.', error.message);
        process.exit(1); 
    }
}

// Execute the main async function to start the application
startServer();