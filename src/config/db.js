import pg from "pg";

const pool = process.env.DATABASE_URL
    ? new pg.Pool({
          connectionString: process.env.DATABASE_URL,
      })
    : new pg.Pool({
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT),
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_NAME,
      });

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL pool error:", err);
});

export default pool;