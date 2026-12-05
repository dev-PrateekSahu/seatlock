import api from "../api/client";
import { useState,useEffect } from "react";



function GenerateSeatsForm() {
    const [eventId,setEventId] = useState('');
    const [rows,setRows] = useState('');
    const [seatsPerRow,setSeatsPerRow] = useState('');
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');

    async function handleGenerateSeat(e){
        e.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');

        try{
            const response = await api.post(`/events/${eventId}/seats/generate`,{rows: Number(rows), seatsPerRow: Number(seatsPerRow)});
            setMessage(`Generated ${response.data.count} seats for Event #${eventId}!`);
            setRows('');
            setSeatsPerRow('');
            setEventId('');
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to generate seats for the event");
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

    let buttonText = "Generate Seats";
    if(loading){
        buttonText = "Generating...";
    }

    return (
        <div className="max-w-sm space-y-4">
            <h2 className="text-lg font-semibold text-slate-100">Generate Seats</h2>

            <form onSubmit={handleGenerateSeat} className="space-y-4">
                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Rows</label>
                    <input type="number" value = {rows} min={1} max={26} onChange={(e)=>{
                        setRows(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>

                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Seats Per Row</label>
                    <input type="number" value = {seatsPerRow} min={1} max={50} onChange={(e)=>{
                        setSeatsPerRow(e.target.value)
                    }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                </div>
                <div className="space-y-1">
                    <label className="block text-sm text-slate-300">Event ID</label>
                    <input type="number" min="1" value = {eventId} onChange={(e)=>{
                        setEventId(e.target.value)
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

export default GenerateSeatsForm;