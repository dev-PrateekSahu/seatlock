import api from "../api/client";
import { useState,useEffect } from "react";

function MyBookingsPage() {

    const [bookings,setBookings] = useState([]);
    const [loading,setLoading] = useState(true);
    const [error,setError] = useState('');
    const [actionError,setActionError] = useState('');
    const [actionMessage,setActionMessage] = useState('');
    const [busyBookingId,setBusyBookingId] = useState(null);

    async function fetchBookings(showLoading = true){
        setError('');
        if(showLoading){
            setLoading(true);
        }
        try{
            const response = await api.get('/bookings/my');
            setBookings(response.data.bookings);
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Could not load bookings");
            }
        }finally{
            if(showLoading){
                setLoading(false);
            }
        }
    }

    useEffect(()=>{
        fetchBookings();

        const timer = setInterval(()=>{
            fetchBookings(false);
        },5000);

        return ()=>{clearInterval(timer);} 
    },[])

    async function handleCancelBooking(bookingId){
        setBusyBookingId(bookingId);
        setActionError("");
        setActionMessage("");

        try{
            const response = await api.delete(`/bookings/${bookingId}`);
            setActionMessage(response.data.message || "Booking cancelled");
            await fetchBookings(false);
        }catch(err){
            if(err.response?.data?.error){
                setActionError(err.response.data.error);
            }else{
                setActionError("Could not cancel booking");
            }
        }finally{
            setBusyBookingId(null);
        }
    }

    let feedbackBox = null;
    if(actionError){
        feedbackBox = <p className="text-sm text-red-400">{actionError}</p>;
    }else if(actionMessage){
        feedbackBox = <p className="text-sm text-emerald-400">{actionMessage}</p>;
    }

    let content;
    if(loading){
        content = <p className="text-slate-400">Loading bookings...</p>;
    }else if(error){
        content = <p className="text-red-400">Error: {error}</p>;
    }else if(bookings.length===0){
        content = <p className="text-slate-400">You have no bookings yet.</p>;
    }else{
        content = (
            <div className="space-y-3 max-w-2xl">
                {bookings.map((booking)=>{
                    let statusStyle = "text-emerald-400";
                    if(booking.booking_status==="CANCELLED"){
                        statusStyle = "text-slate-500";
                    }

                    let buttonLabel = "Cancel Booking";
                    if(busyBookingId===booking.booking_id){
                        buttonLabel = "Cancelling...";
                    }

                    let cancelButton = null;
                    if(booking.booking_status!=="CANCELLED"){
                        cancelButton = (
                            <button
                                onClick={()=>{handleCancelBooking(booking.booking_id)}}
                                disabled={busyBookingId===booking.booking_id}
                                className="px-3 py-1.5 text-sm rounded bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30 disabled:opacity-50"
                            >
                                {buttonLabel}
                            </button>
                        );
                    }

                    return (
                        <div
                            key={booking.booking_id}
                            className="p-4 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-4"
                        >
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <h3 className="font-semibold text-slate-100">
                                        {booking.event_title}
                                    </h3>
                                    <span className={`text-xs font-mono ${statusStyle}`}>
                                        ({booking.booking_status})
                                    </span>
                                </div>
                                <p className="text-sm text-slate-400">
                                    Seat <span className="font-semibold text-slate-200">{booking.seat_code}</span> · {booking.venue}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {new Date(booking.event_date).toLocaleString()}
                                </p>
                            </div>
                            {cancelButton}
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-bold text-slate-100">My Bookings</h1>
            {feedbackBox}
            {content}
        </div>
    );
}

export default MyBookingsPage