import express from "express";
import pg from "pg";

const app = express();
app.use(express.json());

const pool = new pg.Pool({
  host:process.env.DB_HOST,
  port:Number(process.env.DB_PORT),
  user:process.env.DB_USER,
  password:process.env.DB_PASSWORD,
  database:process.env.DB_NAME,
});

// Route 1: Check if server is alive
app.get("/health", (req, res) => {
  return res.status(200).json({ status: "ok" });
});

// Route 2: Show all seats
app.get("/seats", async(req, res) => {
    const result = await pool.query(
      "SELECT * FROM seats ORDER BY id"
    );
    return res.status(200).json({seats:result.rows});
});



// Route 3: Book a seat
app.post("/seats/:seatCode/book", async(req, res) => {
  const seatCode = req.params.seatCode;
  const userName = req.body?.userName;

  if (!userName) {
    return res.status(400).json({ error: "userName is required" });
  }
  
  const client = await pool.connect();

  // TODO
  try{
    await client.query("BEGIN");
    const findResult = await client.query('SELECT * FROM seats WHERE seat_code = $1 FOR UPDATE',[seatCode]);
    const mySeat = findResult.rows[0];

    if(!mySeat){
      await client.query("ROLLBACK");
      return res.status(404).json({error:"Seat doesn't exist"});
    }else{
      if(mySeat.status==='BOOKED'){
        await client.query("ROLLBACK");
        return res.status(409).json({error:"Seat already booked"});
      }else{
        const updateResult = await client.query("UPDATE seats SET status = $1, booked_by = $2 WHERE seat_code = $3 RETURNING *",["BOOKED",userName,seatCode]);
        await client.query("COMMIT");  
        return res.status(200).json({error:"Seat booked",seat:updateResult.rows[0]});
      }
    }

  }catch(err){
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






