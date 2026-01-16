const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const session = require("express-session");
const passport = require("passport");
const admin = require('firebase-admin');
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const User = require("./models/User");

// Initialize Firebase Admin
if (!admin.apps.length && process.env.FIREBASE_PRIVATE_KEY) {
  try {
    // For development, you can use a service account key file
    // In production, use environment variables or Google Cloud credentials
    const serviceAccount = {
      "type": "service_account",
      "project_id": process.env.FIREBASE_PROJECT_ID || "payroll-co",
      "private_key_id": "your-private-key-id",
      "private_key": process.env.FIREBASE_PRIVATE_KEY,
      "client_email": process.env.FIREBASE_CLIENT_EMAIL || "firebase-adminsdk-xxxxx@payroll-co.iam.gserviceaccount.com",
      "client_id": "your-client-id",
      "auth_uri": "https://accounts.google.com/o/oauth2/auth",
      "token_uri": "https://oauth2.googleapis.com/token"
    };

    // Try to initialize with environment variable first, then fallback to service account
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    console.log('Firebase Admin initialized successfully');
  } catch (error) {
    console.warn('Firebase Admin initialization failed:', error.message);
    console.warn('Google login via Firebase will not work until Firebase Admin is properly configured');
  }
} else if (!process.env.FIREBASE_PRIVATE_KEY) {
  console.warn('Firebase Admin not initialized - FIREBASE_PRIVATE_KEY not found in environment');
  console.warn('Google login via Firebase will not work until Firebase Admin is properly configured');
}

// Initialize Passport
require('./config/passport');

const app = express();

// Middleware
app.use(session({
  secret: process.env.JWT_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true in production with HTTPS
}));

app.use(passport.initialize());
app.use(passport.session());

app.use(cors({
  origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);

// Simple profile routes
app.get("/api/users/profile/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.put("/api/users/profile/:id", async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { profile: req.body.profile } },
      { new: true, runValidators: true }
    );
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mock routes to prevent 404 errors
app.get("/api/departments", (req, res) => {
  res.json([
    { id: 1, name: "Engineering" },
    { id: 2, name: "HR" },
    { id: 3, name: "Finance" }
  ]);
});

app.get("/api/payrolls", (req, res) => {
  res.json([]);
});

app.get("/api/leaves", (req, res) => {
  res.json([]);
});

app.get("/api/attendance/:employeeId", (req, res) => {
  res.json([]);
});

app.get("/api/reports/payroll", (req, res) => {
  res.json([]);
});

app.get("/api/reports/employees", (req, res) => {
  res.json([]);
});

app.get("/api/documents/:employeeId", (req, res) => {
  res.json([]);
});

app.get("/api", (req, res) => {
  res.json({ message: "Welcome to the Employee Payroll API" });
});

mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/payroll")
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.log("MongoDB connection error:", err));

console.log("Server starting...");

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
