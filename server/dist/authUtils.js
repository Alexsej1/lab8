"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeTestUsers = exports.getUserByUsername = exports.getUserById = exports.loginUser = exports.registerUser = exports.verifyToken = exports.generateToken = exports.users = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
// Secret key for JWT (in production, use environment variables)
const JWT_SECRET = "your-secret-key-here-change-in-production";
const JWT_EXPIRES_IN = "1h";
exports.users = [];
// Helper function to generate JWT token
const generateToken = (userId, username) => {
    return jsonwebtoken_1.default.sign({ userId, username }, JWT_SECRET, {
        expiresIn: JWT_EXPIRES_IN,
    });
};
exports.generateToken = generateToken;
// Helper function to verify JWT token
const verifyToken = (token) => {
    try {
        const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        return decoded;
    }
    catch (error) {
        console.error("JWT verification failed:", error);
        return null;
    }
};
exports.verifyToken = verifyToken;
// Register a new user
const registerUser = async (username, password) => {
    // Check if user already exists
    const existingUser = exports.users.find((user) => user.username === username);
    if (existingUser) {
        throw new Error("Username already taken");
    }
    // Hash password
    const hashedPassword = await bcryptjs_1.default.hash(password, 10);
    // Create new user
    const newUser = {
        id: `user-${Date.now()}`,
        username,
        password: hashedPassword,
    };
    exports.users.push(newUser);
    return newUser;
};
exports.registerUser = registerUser;
// Login user
const loginUser = async (username, password) => {
    // Find user
    const user = exports.users.find((user) => user.username === username);
    if (!user) {
        throw new Error("Invalid credentials");
    }
    // Check password
    const isPasswordValid = await bcryptjs_1.default.compare(password, user.password);
    if (!isPasswordValid) {
        throw new Error("Invalid credentials");
    }
    // Generate token
    const token = (0, exports.generateToken)(user.id, user.username);
    return { user, token };
};
exports.loginUser = loginUser;
// Get user by ID
const getUserById = (userId) => {
    return exports.users.find((user) => user.id === userId) || null;
};
exports.getUserById = getUserById;
// Get user by username
const getUserByUsername = (username) => {
    return exports.users.find((user) => user.username === username) || null;
};
exports.getUserByUsername = getUserByUsername;
// Initialize with some test users for development
const initializeTestUsers = async () => {
    try {
        await (0, exports.registerUser)("admin", "admin123");
        await (0, exports.registerUser)("user1", "password1");
        await (0, exports.registerUser)("user2", "password2");
        console.log("Test users initialized");
    }
    catch (error) {
        console.log("Test users already exist or error:", error.message);
    }
};
exports.initializeTestUsers = initializeTestUsers;
