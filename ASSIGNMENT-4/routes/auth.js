
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { getDB } = require("../db");
const appEvents = require("../events");

const router = express.Router();

const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;

// ==========================================
// 1. USER SIGNUP
// ==========================================

router.post("/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body || {};

    // Validate required fields
    if (!username || !email || !password) {
      return res.status(400).json({
        message: "username, email and password are required"
      });
    }

    // Validate username
    if (
      typeof username !== "string" ||
      !USERNAME_RE.test(username)
    ) {
      return res.status(400).json({
        message: "Username must be 3-24 characters"
      });
    }

    // Validate email
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        message: "Invalid email address"
      });
    }

    // Validate password
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return res.status(400).json({
        message: "Password must be 8-72 characters"
      });
    }

    const users = getDB().collection("users");

    const normalizedEmail = email.toLowerCase().trim();

    // Check existing user
    const existingUser = await users.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    // Hash password using bcrypt
    const rounds = Number(process.env.BCRYPT_ROUNDS || 12);

    const hashedPassword = await bcrypt.hash(
      password,
      rounds
    );

    // Save user in MongoDB
    const result = await users.insertOne({
      username: username.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "user",
      createdAt: new Date()
    });

    // Emit registration event
    appEvents.emit("user:registered", {
      userId: result.insertedId.toString(),
      username: username.trim()
    });

    return res.status(201).json({
      message: "User registered",
      id: result.insertedId.toString(),
      username: username.trim(),
      email: normalizedEmail
    });

  } catch (error) {
    console.error("SIGNUP ERROR:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    return res.status(500).json({
      message: "Server error"
    });
  }
});


// ==========================================
// 2. USER LOGIN
// ==========================================

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    // Validate fields
    if (!email || !password) {
      return res.status(400).json({
        message: "email and password are required"
      });
    }

    // Find user in MongoDB
    const user = await getDB().collection("users").findOne({
      email: String(email).toLowerCase().trim()
    });

    // Check user exists
    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    // Verify password using bcrypt
    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user._id.toString(),
        username: user.username,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1h"
      }
    );

    // Successful login response
    return res.status(200).json({
      message: "Login successful",
      token: token,
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      message: "Server error"
    });
  }
});

module.exports = router;
