import api from "../api/client";
import { useState,useEffect } from "react";
import { useParams, Link } from "react-router";




function EventSeatsPage() {
    const {eventId} = useParams();
    const [seats, setSeats] = useState([]);
    const [eventStatus, setEventStatus] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [actionError, setActionError] = useState("");
    const [busySeat, setBusySeat] = useState("");
    const [heldSeat, setHeldSeat] = useState("");


    
    async function fetchSeats(showLoading = true){
        if(showLoading) {
            setLoading(true);
        }
        setError("");
        try{
            const response = await api.get(`/events/${eventId}/seats`);
            setSeats(response.data.seats);
            setEventStatus(response.data.eventStatus);
        }catch(err){
            setError(err.message||"Could not load seats");
        }finally{
            if(showLoading){
                setLoading(false);
            }
        }
    }

    useEffect(()=>{
        fetchSeats();

        const timer = setInterval(() => {
            fetchSeats(false);
        }, 5000);

        return () => {
            clearInterval(timer);
        };
    },[eventId]);


    async function handleHoldSeat(seatCode){
        setBusySeat(seatCode);
        setActionError("");
        setActionMessage("");
        try{
            const response = await api.post(`/events/${eventId}/seats/${seatCode}/hold`);
            setActionMessage(response.data.message || `Seat ${seatCode} Held`);
            await fetchSeats(false);
            setHeldSeat(seatCode);
        }catch(err){
            if (err.response && err.response.data && err.response.data.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError(err.message || "Could not hold seat");
            }
        }finally{
            setBusySeat("");
        }
    }
    
    async function handleConfirmSeat() {
        setBusySeat(heldSeat);
        setActionError("");
        setActionMessage("");
        try{
            const response = await api.post(`/events/${eventId}/seats/${heldSeat}/confirm`);
            setActionMessage(response.data.message || `Seat ${heldSeat} Confirmed`);
            setHeldSeat("");
            await fetchSeats(false);
        }catch(err){
            if (err.response && err.response.data && err.response.data.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError(err.message || "Could not confirm seat");
            }
        }finally{
            setBusySeat("");
        }
    }

    async function handleReleaseHold() {
        setBusySeat(heldSeat);
        setActionError("");
        setActionMessage("");
        try{
            const response = await api.delete(`/events/${eventId}/seats/${heldSeat}/hold`);
            setActionMessage(response.data.message || `Hold on ${heldSeat} Released`);
            setHeldSeat("");
            await fetchSeats(false);
        }catch(err){
            if (err.response && err.response.data && err.response.data.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError(err.message || "Could not release hold on seat");
            }
        }finally{
            setBusySeat("");
        }
    }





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
                    
                    const isDisabled = (seat.status !== 'AVAILABLE' || eventStatus !== 'ACTIVE' || busySeat===seat.seat_code);

                    return (
                        <button
                            key={seat.id}
                            disabled = {isDisabled}
                            onClick={()=>{handleHoldSeat(seat.seat_code)}}
                            className={`border rounded-lg p-3 text-center ${seatStyle}`}
                        >
                            <p className="font-bold">{seat.seat_code}</p>
                            <p className="text-xs">{seat.status}</p>
                        </button>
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

    let feedbackBox = null;
    if (actionError) {
        feedbackBox = <p className="text-sm text-red-400">{actionError}</p>;
    } else if (actionMessage) {
        feedbackBox = <p className="text-sm text-emerald-400">{actionMessage}</p>;
    }
    let holdActionBox = null;
    if (heldSeat) {
        holdActionBox = (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-900 border border-slate-700 max-w-md">
                <span className="text-sm text-amber-300 font-medium">
                    Holding {heldSeat}
                </span>
                <button
                    onClick={handleConfirmSeat}
                    disabled={busySeat === heldSeat}
                    className="px-3 py-1.5 text-sm rounded bg-emerald-500 text-slate-950 font-medium hover:bg-emerald-400 disabled:opacity-50"
                >
                    Confirm Booking
                </button>
                <button
                    onClick={handleReleaseHold}
                    disabled={busySeat === heldSeat}
                    className="px-3 py-1.5 text-sm rounded bg-slate-800 text-slate-200 border border-slate-600 hover:bg-slate-700 disabled:opacity-50"
                >
                    Release Hold
                </button>
            </div>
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
            {feedbackBox}
            {holdActionBox}
            {content}
        </div>
    )
}

export default EventSeatsPage;