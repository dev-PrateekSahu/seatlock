import api from "../api/client";
import { Link } from "react-router";
import { useEffect, useState } from "react";

function EventsPage() {
    const [events,setEvents] = useState([]);
    const [loading,setLoading] = useState(true);
    const [error,setError] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    useEffect(()=>{
        async function fetchEvents(){
            setLoading(true);
            setError("");

            try{
                let url = '/events';
                if(statusFilter!=='ALL'){
                    url += `?status=${statusFilter}`;
                }
                const response = await api.get(url);
                setEvents(response.data.events);
            }catch(err){
                setError(err.message || "Could not load events");
            }finally{
                setLoading(false);
            }
        }

            fetchEvents();
        },[statusFilter]
    );

    function getButtonClass(value){
        if (statusFilter === value) {
            return "px-3 py-1 rounded text-sm bg-emerald-500 text-slate-950 font-medium";
        } else {
            return "px-3 py-1 rounded text-sm bg-slate-800 text-slate-300 hover:bg-slate-700";
        }
    }



    let content;
    if(loading){
        content = <p className="text-slate-400">Loading events...</p>;
    }else if(error){
        content = <p className="text-red-400">Error: {error}</p>;
    }else if (events.length===0){
        content = <p className="text-slate-400">No events found.</p>;
    }else{
        content = events.map((event)=>{
            let statusColor = "text-emerald-400";
            if(event.status==="CANCELLED"){
                statusColor = "text-red-400";
            }
            return (
                <div key = {event.id} className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-slate-100">
                            {event.title}
                        </h2>
                        <span className={`text-xs font-mono ${statusColor}`}>
                            {event.status}
                        </span>
                    </div>

                    <p className="text-sm text-slate-400">{event.venue}</p>
                    <p className="text-sm text-slate-400">{new Date(event.event_date).toLocaleString()}</p>

                    <Link to = {`/events/${event.id}`} className="inline-block text-sm text-emerald-400 hover:underline">
                        View Seats →
                    </Link>
                </div>
            );
        })
    }

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-bold text-slate-100">Events</h1>
            <div className="flex gap-2 ">
                <button onClick={()=>{
                    setStatusFilter("ALL")
                }}
                className={getButtonClass('ALL')}
                > All </button>
                <button onClick={()=>{
                    setStatusFilter("ACTIVE")
                }}
                className={getButtonClass('ACTIVE')}
                > Active </button>
                <button onClick={()=>{
                    setStatusFilter("CANCELLED")
                }}
                className={getButtonClass('CANCELLED')}
                > Cancelled </button>

            </div>
            {content}
        </div>
    )
}

export default EventsPage;