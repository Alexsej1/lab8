import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

// Secret key for JWT (in production, use environment variables)
const JWT_SECRET = "your-secret-key-here-change-in-production";
const JWT_EXPIRES_IN = "1h";

// Mock user database
interface User {
  id: string;
  username: string;
  password: string;
}

export const users: User[] = [];

// Helper function to generate JWT token
export const generateToken = (userId: string, username: string): string => {
  return jwt.sign({ userId, username }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
};

// Helper function to verify JWT token
export const verifyToken = (
  token: string,
): { userId: string; username: string } | null => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      username: string;
    };
    return decoded;
  } catch (error) {
    console.error("JWT verification failed:", error);
    return null;
  }
};

// Register a new user
export const registerUser = async (
  username: string,
  password: string,
): Promise<User> => {
  // Check if user already exists
  const existingUser = users.find((user) => user.username === username);
  if (existingUser) {
    throw new Error("Username already taken");
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create new user
  const newUser: User = {
    id: `user-${Date.now()}`,
    username,
    password: hashedPassword,
  };

  users.push(newUser);
  return newUser;
};

// Login user
export const loginUser = async (
  username: string,
  password: string,
): Promise<{ user: User; token: string }> => {
  // Find user
  const user = users.find((user) => user.username === username);
  if (!user) {
    throw new Error("Invalid credentials");
  }

  // Check password
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new Error("Invalid credentials");
  }

  // Generate token
  const token = generateToken(user.id, user.username);

  return { user, token };
};

// Get user by ID
export const getUserById = (userId: string): User | null => {
  return users.find((user) => user.id === userId) || null;
};

// Get user by username
export const getUserByUsername = (username: string): User | null => {
  return users.find((user) => user.username === username) || null;
};

// Initialize with some test users for development
export const initializeTestUsers = async () => {
  try {
    await registerUser("admin", "admin123");
    await registerUser("user1", "password1");
    await registerUser("user2", "password2");
    console.log("Test users initialized");
  } catch (error: any) {
    console.log("Test users already exist or error:", error.message);
  }
};
