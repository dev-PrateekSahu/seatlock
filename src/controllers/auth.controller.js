import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";

export async function register(req, res) {
    const { name: rawName, email: rawEmail, password } = req.body ?? {};

    if (
        typeof rawName !== "string" ||
        typeof rawEmail !== "string" ||
        typeof password !== "string"
    ) {
        return res.status(400).json({ error: "name, email, and password must be strings" });
    }

    const name = rawName.trim();
    const email = rawEmail.trim().toLowerCase();

    if (!name || !email || !password) {
        return res.status(400).json({ error: "name, email, and password are required" });
    }

    if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    try {
        const password_hash = await bcrypt.hash(password, 10);

        const result = await pool.query(
            "INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id, email, name, role, created_at",
            [email, name, password_hash]
        );

        return res.status(201).json({ message: "User registered", user: result.rows[0] });
    } catch (err) {
        if (err.code === "23505") {
            return res.status(409).json({ error: "Email already registered" });
        }
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function login(req, res) {
    const { email: rawEmail, password } = req.body ?? {};

    if (typeof rawEmail !== "string" || typeof password !== "string") {
        return res.status(400).json({ error: "email and password must be strings" });
    }

    const email = rawEmail.trim().toLowerCase();

    if (!email || !password) {
        return res.status(400).json({ error: "email and password are required" });
    }

    try {
        const findResult = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
        );

        const user = findResult.rows[0];
        if (!user) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const token = jwt.sign(
            { userId: user.id, name: user.name, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        return res.status(200).json({
            message: "Login successful",
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role },
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}