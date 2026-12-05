import pool from "../config/db.js";


function parseBookingId(rawId){
    const id = Number(rawId);
    if(!Number.isInteger(id) || id<=0){
        return null;
    }
    return id;
}

export async function getMyBookings(req, res) {
    const userId = req.user.userId;

    try {
        const result = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.status AS booking_status,
                b.created_at AS booked_at,
                s.id AS seat_id,
                s.seat_code,
                e.id AS event_id,
                e.title AS event_title,
                e.venue,
                e.event_date,
                e.status AS event_status
             FROM bookings b
             JOIN seats s ON b.seat_id = s.id
             JOIN events e ON s.event_id = e.id
             WHERE b.user_id = $1
             ORDER BY b.created_at DESC`,
            [userId]
        );

        return res.status(200).json({ bookings: result.rows });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}


export async function cancelBookings(req,res){
    const bookingId = parseBookingId(req.params.bookingId);

    if(!bookingId){
        return res.status(400).json({error:"Invalid booking id"});
    }

    const userId = req.user.userId;
    let client;
    try{
        client = await pool.connect();
        await client.query("BEGIN");
        const findResult = await client.query(
            `SELECT b.id, b.user_id, b.seat_id, b.status, e.event_date
             FROM bookings b
             JOIN seats s ON b.seat_id = s.id
             JOIN events e ON s.event_id = e.id
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );

        const myBooking = findResult.rows[0];
        if(!myBooking){
            await client.query("ROLLBACK");
            return res.status(404).json({error:"Booking not found"});
        }

        if(myBooking.user_id!==userId){
            await client.query('ROLLBACK');
            return res.status(403).json({error:"You can only cancel your own booking"});
        }

        
        if(myBooking.status==='CANCELLED'){
            await client.query("ROLLBACK");
            return res.status(409).json({error:"Booking is already cancelled"});
        }

        if (new Date(myBooking.event_date) <= new Date()) {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Cannot cancel a booking for a past event" });
        }

        const updateBooking = await client.query(
            'UPDATE bookings SET status = $1 WHERE id = $2 RETURNING id,user_id,seat_id,status',['CANCELLED',bookingId]
        );

        const seatId = updateBooking.rows[0].seat_id;
        const updateSeat = await client.query(
            'UPDATE seats SET status = $1 WHERE id = $2 RETURNING id,seat_code,event_id,status',['AVAILABLE',seatId]
        );

        await client.query("COMMIT");
        return res.status(200).json({message: "Booking cancelled", booking: updateBooking.rows[0], seat: updateSeat.rows[0]});
    }catch(err){
        console.error(err);
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }
        return res.status(500).json({error:"Something went wrong"});
    }finally{
        if(client){
            client.release();
        }
    }
}