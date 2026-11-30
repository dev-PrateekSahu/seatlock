
import express from "express";
import pg from "pg";
import { createClient } from "redis";

const redisClient = createClient({
    url: process.env.REDIS_URL
});

redisClient.on("error", (err) => {
    console.error("Redis error:", err);
});

await redisClient.connect();
console.log("Connected to Redis");

const app = express();
app.use(express.json());

const pool = new pg.Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
});

// Route 1: Check if server is alive
app.get("/health", async (req, res) => {
    const redisReply = await redisClient.ping();
    return res.status(200).json({ status: "ok", redis: redisReply });
});

// Route 2: Show all seats
app.get("/seats", async (req, res) => {
    const result = await pool.query(
        "SELECT * FROM seats ORDER BY id"
    );
    return res.status(200).json({ seats: result.rows });
});

//! USING REDIS

app.post("/seats/:seatCode/hold", async (req, res) => {
    const userName = req.body?.userName;
    const seatCode = req.params.seatCode;

    if (!userName) {
        return res.status(400).json({ error: "userName is required" });
    }

    const findResult = await pool.query(
        "SELECT * FROM seats WHERE seat_code = $1", [seatCode]
    );

    const mySeat = findResult.rows[0];

    if (!mySeat) {
        return res.status(404).json({ error: "seat doesn't exist" });
    }

    if (mySeat.status === "BOOKED") {
        return res.status(409).json({ error: "seat is already booked" });
    } else {
        const lockKey = `lock:seat:${seatCode}`;
        const lock = await redisClient.set(lockKey, userName, {
            EX: 60,
            NX: true,
        });

        if (!lock) {
            return res.status(409).json({ error: "Seat is already occupied by another user" });
        } else {
            return res.status(200).json({
                message: "Seat occupied for 60 seconds",
                heldBy: userName
            });
        }
    }
});

app.post("/seats/:seatCode/confirm", async (req, res) => {
    const seatCode = req.params.seatCode;
    const userName = req.body?.userName;

    if(!userName){
        return res.status(400).json({error:"username is required"});
    }

    const lockKey = `lock:seat:${seatCode}`;
    const lockedBy = await redisClient.get(lockKey);

    if(!lockedBy){
        return res.status(409).json({error:"Hold expired or seat not held"});
    }else if (lockedBy!=userName){
        return res.status(403).json({error:"Seat is held by another user"});
    }else{

        const client = await pool.connect();
        try{
            await client.query("BEGIN");
            const findResult = await client.query(
                "SELECT * FROM seats WHERE seat_code = $1 FOR UPDATE",[seatCode]
            );
            const mySeat = findResult.rows[0];
            if(!mySeat){
                await client.query("ROLLBACK");
                return res.status(404).json({error:"Seat does not exist"});
            }else if (mySeat.status==="BOOKED"){
                await client.query("ROLLBACK");
                return res.status(409).json({error:"Seat already booked"});
            }else{
                const updateResult = await client.query(
                    'UPDATE seats SET status=$1, booked_by = $2 WHERE seat_code = $3 RETURNING *',["BOOKED",userName,seatCode]
                );
                await client.query("COMMIT");
                await redisClient.del(lockKey);    
                return res.status(200).json({message:"Seat booked",seat:updateResult.rows[0]});
            }
        }catch(err){
            await client.query('ROLLBACK');
            console.log(err);
            return res.status(500).json({error:"Something went wrong"});
        }finally{
            client.release();
        }
    }
});

// Route 3: Book a seat
//! USING TRANSACTIONS 
app.post("/seats/:seatCode/book", async (req, res) => {
    const seatCode = req.params.seatCode;
    const userName = req.body?.userName;

    if (!userName) {
        return res.status(400).json({ error: "userName is required" });
    }

    const client = await pool.connect();

    // TODO
    try {
        await client.query("BEGIN");

        const findResult = await client.query(
            'SELECT * FROM seats WHERE seat_code = $1 FOR UPDATE',
            [seatCode]
        );

        const mySeat = findResult.rows[0];

        if (!mySeat) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Seat doesn't exist" });
        } else {
            if (mySeat.status === 'BOOKED') {
                await client.query("ROLLBACK");
                return res.status(409).json({ error: "Seat already booked" });
            } else {
                const updateResult = await client.query(
                    "UPDATE seats SET status = $1, booked_by = $2 WHERE seat_code = $3 RETURNING *",
                    ["BOOKED", userName, seatCode]
                );

                await client.query("COMMIT");

                return res.status(200).json({
                    error: "Seat booked",
                    seat: updateResult.rows[0]
                });
            }
        }

    } catch (err) {
        await client.query("ROLLBACK");
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        client.release();
    }
});

app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});
