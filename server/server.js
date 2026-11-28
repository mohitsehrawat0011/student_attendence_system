const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const apiRoutes = require('./routes/apiRoutes');
const { initCronJobs } = require('./services/cronService');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smartattend';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or same-origin)
      if (!origin || origin === CLIENT_URL || origin.startsWith('http://localhost:')) {
        callback(null, true);
      } else {
        callback(null, true); // Dev-friendly permissive CORS
      }
    },
    credentials: true
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check API
app.get('/api/health', (req, res) => {
  const dbState = ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState];
  res.status(200).json({
    status: 'healthy',
    app: 'SmartAttend API',
    database: dbState,
    timestamp: new Date().toISOString()
  });
});

// Mount Central API Routes
app.use('/api', apiRoutes);

// Global Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('[Error Handler]', err);

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: messages.join(', ') });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'Field';
    return res.status(400).json({
      success: false,
      message: `A record with this ${field} already exists.`
    });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Database Connection & Server Startup
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log(`[SmartAttend Server] Connected to MongoDB database successfully.`);
    // Initialize scheduled cron jobs
    initCronJobs();
  })
  .catch((err) => {
    console.warn(`[SmartAttend Server Warning] MongoDB connection failed: ${err.message}`);
    console.warn(`[SmartAttend Server] Ensure MongoDB is running locally or set MONGO_URI in server/.env with your MongoDB Atlas connection string.`);
  });

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 SmartAttend Backend running on port ${PORT}`);
  console.log(`📡 API Health: http://localhost:${PORT}/api/health`);
  console.log(`=======================================================`);
});

module.exports = app;
