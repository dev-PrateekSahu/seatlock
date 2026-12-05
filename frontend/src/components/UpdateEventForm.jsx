import api from "../api/client";
import { useState } from "react";

function UpdateEventForm() {
    const [eventId,setEventId] = useState('');
    const [title,setTitle] = useState('');
    const [venue,setVenue] = useState('');
    const [eventDate,setEventDate] = useState('');
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');

    async function handleUpdateEvent(e){
        e.preventDefault();
        setError('');
        setMessage('');

        const payload = {};
        if(title.trim()){
            payload.title = title.trim();
        }
        if(venue.trim()){
            payload.venue = venue.trim();
        }
        if(eventDate){
            payload.event_date = new Date(eventDate).toISOString();
        }

        if(Object.keys(payload).length === 0){
            setError("Enter at least one field to update");
            return;
        }

        setLoading(true);

        try{
            const response = await api.patch(`/events/${eventId}`,payload);
            setMessage(`Event #${response.data.event.id} updated!`);
            setEventId('');
            setTitle('');
            setVenue('');
            setEventDate('');
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to update the event");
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

    let buttonText = "Update Event";
    if(loading){
        buttonText = "Updating...";
    }

    return (
        <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-100">Update Event</h2>

            <form onSubmit={handleUpdateEvent} className="space-y-4">
                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Event ID</label>
                    <input type="number" min="1" value={eventId} onChange={(e)=>{
                        setEventId(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">New Title (optional)</label>
                    <input type="text" value={title} onChange={(e)=>{
                        setTitle(e.target.value)
                    }} className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">New Venue (optional)</label>
                    <input type="text" value={venue} onChange={(e)=>{
                        setVenue(e.target.value)
                    }} className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">New Date (optional)</label>
                    <input type="datetime-local" value={eventDate} onChange={(e)=>{
                        setEventDate(e.target.value)
                    }} className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                {errorBox}
                {messageBox}

                <button type="submit" disabled={loading} className="w-full py-2 rounded bg-sky-500 text-slate-950 font-medium hover:bg-sky-400 disabled:opacity-50">
                    {buttonText}
                </button>
            </form>
        </div>
    );
}

export default UpdateEventForm;