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

  // TODO:
  const findResult = await pool.query(
    "SELECT * FROM seats WHERE seat_code = $1",[seatCode]
  );
  const mySeat = findResult.rows[0];
  // const mySeat = findSeat(seatCode);
  if(!mySeat){
    return res.status(404).json({error:"Seat not found"});
  }else if (mySeat.status==='BOOKED'){
    return res.status(409).json({error:"Seat is already booked"});  
  } else{
    const updateStatus = await pool.query(
      "UPDATE seats SET status = $1, booked_by= $2 WHERE seat_code = $3 RETURNING *",['BOOKED',userName,seatCode]
    );
    return res.status(200).json({ message: "Seat booked", seat: updateStatus.rows[0] });
  }

  // 1. Call findSeat(seatCode). If null, return status 404 with { error: "Seat not found" }
  // 2. If seat.status === "BOOKED", return status 409 with { error: "Seat already booked" }
  // 3. Otherwise set seat.status = "BOOKED" and seat.bookedBy = userName,
  //    then return status 200 with { message: "Seat booked", seat }
});

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});






