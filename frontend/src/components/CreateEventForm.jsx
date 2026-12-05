import api from "../api/client";
import { useState,useEffect } from "react";



function CreateEventForm() {
    const [title,setTitle] = useState('');
    const [venue,setVenue] = useState('');
    const [eventDate,setEventDate] = useState('');
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');

    async function handleCreateEvent(e){
        e.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');

        try{
            const response = await api.post('/events',{title,venue,event_date:new Date(eventDate).toISOString()});
            setMessage(`Event #${response.data.event.id} created!`);
            setTitle('');
            setVenue('');
            setEventDate('');
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to create the event");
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

    let buttonText = "Create Event";
    if(loading){
        buttonText = "Creating...";
    }

    return (
        <div className="max-w-sm space-y-4">
            <h2 className="text-lg font-semibold text-slate-100">Create Event</h2>

            <form onSubmit={handleCreateEvent} className="space-y-4">
                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Title</label>
                    <input type="text" value = {title} onChange={(e)=>{
                        setTitle(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Venue</label>
                    <input type="text" value = {venue} onChange={(e)=>{
                        setVenue(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Date</label>
                    <input type="datetime-local" value = {eventDate} onChange={(e)=>{
                        setEventDate(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                {errorBox}
                {messageBox}

                <button type="submit" disabled={loading} className="w-full py-2 rounded bg-emerald-500 text-slate-950 font-medium hover:bg-emerald-400 disabled:opacity-50">
                    {buttonText}
                </button>

            </form>
        </div>
    )
}   

export default CreateEventForm;