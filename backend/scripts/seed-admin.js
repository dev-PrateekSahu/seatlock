import bcrypt from "bcryptjs";
import pool from "../src/config/db.js";

async function seedAdmin() {
    const name = process.env.ADMIN_NAME || "Platform Admin";
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
        console.error("Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env");
        process.exit(1);
    }

    try {
        const passwordHash = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash, role)
             VALUES ($1, $2, $3, 'ADMIN')
             ON CONFLICT (email)
             DO UPDATE SET role = 'ADMIN', password_hash = EXCLUDED.password_hash
             RETURNING id, name, email, role`,
            [name, email.toLowerCase(), passwordHash]
        );

        console.log("Admin ready:", result.rows[0]);
    } catch (err) {
        console.error("Failed to seed admin:", err);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

seedAdmin();