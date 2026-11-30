
import express from "express";
import pg from "pg";
import { createClient } from "redis";
import bcrypt  from "bcryptjs";
import jwt from "jsonwebtoken";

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



// Auth Middleware: Verify JWT before allowing access to protected routes
function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    // 1. Check that authHeader exists and starts with "Bearer "
    //    - If not -> return 401 ({ error: "Authorization token required" })
    if(!authHeader || !authHeader.startsWith("Bearer ")){
        return res.status(401).json({ error: "Authorization token required" });
    }    
    // 2. Extract the raw token (hint: authHeader.split(" ")[1])
    const token = authHeader.split(" ")[1];
    try {
        // 3. Verify token with jwt.verify(token, process.env.JWT_SECRET)
        //    Attach the decoded payload to req.user
        const check = jwt.verify(token,process.env.JWT_SECRET);
        req.user = check;
        next();

        // 4. Call next() to hand control to the route handler
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired token" });
    }
}

// Auth Route 1: Register a new user
app.post("/register", async (req, res) => {
    const name = req.body?.name;
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    if (!name || !email || !password) {
        return res.status(400).json({ error: "name, email, and password are required" });
    }

    if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    try {
        // 1. Hash the password using bcrypt.hash(password, 10)
        const password_hash = await bcrypt.hash(password,10);
        // 2. Insert into users (name, email, password_hash)
        
        const result = await pool.query(
            "INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id, email, name, created_at",
            [email, name, password_hash]
        );

        //    Use RETURNING id, name, email, created_at (NOT RETURNING *)
        return res.status(201).json({message:"User registered",user:result.rows[0]});
        // 3. Return 201 Created with { message: "User registered", user: result.rows[0] }
    } catch (err) {
        if(err.code==="23505"){
            return res.status(409).json({error:"Email already registered"});
        }
        console.error(err);
        
        return res.status(500).json({error:"Something went wrong"});
        // 4. If err.code === "23505", return 409 ("Email already registered")
        //    Otherwise log err and return 500 ("Something went wrong")
    }
});

// Auth Route 2: Login and issue a JWT
app.post("/login", async (req, res) => {
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    if (!email || !password) {
        return res.status(400).json({ error: "email and password are required" });
    }
    
    try {
        // 1. Fetch the user from PostgreSQL by email using pool.query
        //    - If no user found -> return 401 ("Invalid email or password")
        const findResult = await pool.query(
            "SELECT * FROM users WHERE email = $1",[email]
        );
        
        const user = findResult.rows[0];
        if(!user){
            return res.status(401).json({error:"Invalid email or password"});
        }
        
        // 2. Compare password with user.password_hash using bcrypt.compare
        //    - If !isMatch -> return 401 ("Invalid email or password")
        const isMatch = await bcrypt.compare(password,user.password_hash);
        if(!isMatch){
            return res.status(401).json({error:"Invalid email or password"});
        }

        // 3. Sign a JWT with { userId: user.id, name: user.name, email: user.email },
        //    process.env.JWT_SECRET, and { expiresIn: "1h" }
        const token = jwt.sign({userId:user.id,name:user.name,email},process.env.JWT_SECRET,{expiresIn:"1h"})

        // 4. Return 200 with { message: "Login successful", token, user: { id, name, email } }
        //    (Do NOT include password_hash in the response)
        return res.status(200).json({message:"Login successful", token, user:{id:user.id,name:user.name,email:user.email}});

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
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
    const seats = result.rows;
    for(const seat of seats){
        if(seat.status==="AVAILABLE"){
            const lockedBy = await redisClient.get(`lock:seat:${seat.seat_code}`);
            if(lockedBy){
                seat.status = "HELD";
                seat.heldBy = lockedBy;
            }
        }
    }
    return res.status(200).json({ seats });
});

//! USING REDIS

app.post("/seats/:seatCode/hold", requireAuth,async (req, res) => {
    const userName = req.user.email;
    const seatCode = req.params.seatCode;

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

app.post("/seats/:seatCode/confirm", requireAuth,  async (req, res) => {
    const seatCode = req.params.seatCode;
    const userName = req.user.email;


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

app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});
