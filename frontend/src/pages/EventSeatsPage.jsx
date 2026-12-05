import api from "../api/client";
import { useState,useEffect } from "react";
import { useParams, Link } from "react-router";




function EventSeatsPage() {
    const {eventId} = useParams();
    const [seats, setSeats] = useState([]);
    const [eventStatus, setEventStatus] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    
    useEffect(()=>{
        async function fetchSeats(){
            setLoading(true);
            setError("");
            try{
                const response = await api.get(`/events/${eventId}/seats`);
                setSeats(response.data.seats);
                setEventStatus(response.data.eventStatus);
            }catch(err){
                setError(err.message||"Could not load seats");
            }finally{
                setLoading(false);
            }
        }

        fetchSeats();
    },[eventId]);

    let content;
    if(loading){
        content = <p className="text-slate-400">Loading seats...</p>;
    }else if(error){
        content = <p className="text-red-400">Error:{error}</p>;
    }else if(seats.length===0){
        content = <p className="text-slate-400">No seats created for this event yet.</p>;
    }else{
        content = (
            <div className="grid grid-cols-5 gap-3 max-w-md">
                {seats.map((seat)=>{
                   let seatStyle = "bg-emerald-500/20 border-emerald-500 text-emerald-300";
                    if (seat.status === "BOOKED") {
                        seatStyle = "bg-slate-800 border-slate-700 text-slate-500";
                    } else if (seat.status === "HELD") {
                        seatStyle = "bg-amber-500/20 border-amber-500 text-amber-300";
                    }
                    
                    return (
                        <div
                            key={seat.id}
                            className={`border rounded-lg p-3 text-center ${seatStyle}`}
                        >
                            <p className="font-bold">{seat.seat_code}</p>
                            <p className="text-xs">{seat.status}</p>
                        </div>
                    );

                })}
            </div>
        )
    }
    let statusBadge = null;
    if(eventStatus){
        statusBadge = (
        <span className="text-xs font-mono text-slate-400">
            ({eventStatus})
        </span>
    );
    }
    return (
        <div className="space-y-4">
            <Link to='/' className="text-sm text-emerald-400 hover:underline"> Back to Events</Link>
            <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-100">
                    Event #{eventId} Seats
                </h1>
                {statusBadge}
            </div>
            {content}
        </div>
    )
}

export default EventSeatsPage;