import api from "../api/client";
import { useState } from "react";

function CancelEventForm() {
    const [eventId,setEventId] = useState('');
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');

    async function handleCancelEvent(e){
        e.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');

        try{
            const response = await api.patch(`/events/${eventId}/cancel`);
            setMessage(`Event #${eventId} cancelled (${response.data.cancelled_bookings} bookings cancelled).`);
            setEventId('');
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to cancel the event");
            }
        }finally{
            setLoading(false);
        }
    }

    let errorBox = null;
    if(error){
        errorBox = <p className="text-sm text-red-400">{error}</p>;
    }

    let messageBox = null;
    if(message){
        messageBox = <p className="text-sm text-emerald-400">{message}</p>;
    }

    let buttonText = "Cancel Event";
    if(loading){
        buttonText = "Cancelling...";
    }

    return (
        <div className="max-w-sm space-y-4">
            <h2 className="text-lg font-semibold text-slate-100">Cancel Event</h2>

            <form onSubmit={handleCancelEvent} className="space-y-4">
                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Event ID</label>
                    <input type="number" min="1" value={eventId} onChange={(e)=>{
                        setEventId(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                {errorBox}
                {messageBox}

                <button type="submit" disabled={loading} className="w-full py-2 rounded bg-red-500/20 text-red-300 border border-red-500/40 font-medium hover:bg-red-500/30 disabled:opacity-50">
                    {buttonText}
                </button>
            </form>
        </div>
    );
}

export default CancelEventForm;