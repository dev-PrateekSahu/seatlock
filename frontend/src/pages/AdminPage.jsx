import api from "../api/client";
import { useState, useEffect } from "react";

const STATUS_FILTERS = ["PENDING", "APPROVED", "REJECTED", "ALL"];

function getStatusBadgeClass(status){
    if(status === "APPROVED"){
        return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
    }
    if(status === "REJECTED"){
        return "bg-red-500/20 text-red-300 border border-red-500/40";
    }
    return "bg-amber-500/20 text-amber-300 border border-amber-500/40";
}

function AdminPage(){
    const [statusFilter,setStatusFilter] = useState("PENDING");
    const [requests,setRequests] = useState([]);
    const [notes,setNotes] = useState({});
    const [loading,setLoading] = useState(true);
    const [reviewingId,setReviewingId] = useState(null);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');

    async function fetchRequests(filter){
        setLoading(true);
        setError('');

        try{
            let url = "/organizer-requests";
            if(filter !== "ALL"){
                url = `/organizer-requests?status=${filter}`;
            }

            const response = await api.get(url);
            setRequests(response.data.requests);
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to load organizer requests");
            }
        }finally{
            setLoading(false);
        }
    }

    useEffect(()=>{
        fetchRequests(statusFilter);
    },[statusFilter]);

    function handleNoteChange(requestId,value){
        setNotes((prev)=>({
            ...prev,
            [requestId]: value
        }));
    }

    async function handleReview(requestId,decision){
        setReviewingId(requestId);
        setError('');
        setMessage('');

        try{
            const payload = { status: decision };
            const rawNote = notes[requestId];
            if(rawNote && rawNote.trim()){
                payload.admin_note = rawNote.trim();
            }

            await api.patch(`/organizer-requests/${requestId}/review`,payload);
            setMessage(`Request #${requestId} marked as ${decision}.`);
            handleNoteChange(requestId,'');
            fetchRequests(statusFilter);
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to review request");
            }
        }finally{
            setReviewingId(null);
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

    let listContent = null;
    if(loading){
        listContent = <p className="text-sm text-slate-400">Loading requests...</p>;
    }else if(requests.length === 0){
        listContent = <p className="text-sm text-slate-400">No requests found for this filter.</p>;
    }else{
        listContent = (
            <div className="space-y-4">
                {requests.map((req)=>{
                    const isReviewing = reviewingId === req.id;

                    let reviewControls = null;
                    if(req.status === "PENDING"){
                        let noteValue = "";
                        if(notes[req.id]){
                            noteValue = notes[req.id];
                        }

                        reviewControls = (
                            <div className="pt-3 border-t border-slate-800 space-y-3">
                                <input
                                    type="text"
                                    placeholder="Admin note (optional)"
                                    value={noteValue}
                                    onChange={(e)=>{
                                        handleNoteChange(req.id,e.target.value);
                                    }}
                                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-sm text-slate-100"
                                />

                                <div className="flex gap-3">
                                    <button
                                        onClick={()=>{
                                            handleReview(req.id,"APPROVED");
                                        }}
                                        disabled={isReviewing}
                                        className="px-4 py-1.5 rounded bg-emerald-500 text-slate-950 text-sm font-medium hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                                    >
                                        Approve
                                    </button>

                                    <button
                                        onClick={()=>{
                                            handleReview(req.id,"REJECTED");
                                        }}
                                        disabled={isReviewing}
                                        className="px-4 py-1.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 text-sm font-medium hover:bg-red-500/30 disabled:opacity-50 cursor-pointer"
                                    >
                                        Reject
                                    </button>
                                </div>
                            </div>
                        );
                    }

                    let existingNoteBox = null;
                    if(req.status !== "PENDING" && req.admin_note){
                        existingNoteBox = (
                            <p className="text-sm text-slate-300">
                                <span className="text-slate-400">Admin Note: </span>
                                {req.admin_note}
                            </p>
                        );
                    }

                    return (
                        <div key={req.id} className="p-5 rounded-lg bg-slate-900/50 border border-slate-800 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg font-semibold text-slate-100">{req.organization_name}</h2>
                                    <p className="text-xs text-slate-400">
                                        {req.user_name} ({req.user_email}) — Request #{req.id}
                                    </p>
                                </div>

                                <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(req.status)}`}>
                                    {req.status}
                                </span>
                            </div>

                            <p className="text-sm text-slate-300">{req.reason}</p>
                            {existingNoteBox}

                            <p className="text-xs text-slate-500">
                                Submitted: {new Date(req.created_at).toLocaleString()}
                            </p>

                            {reviewControls}
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-3xl">
            <h1 className="text-2xl font-bold text-slate-100">Admin — Organizer Requests</h1>

            <div className="flex flex-wrap gap-2">
                {STATUS_FILTERS.map((filter)=>{
                    let btnClass = "bg-slate-900 text-slate-300 border border-slate-700 hover:border-slate-500";
                    if(statusFilter === filter){
                        btnClass = "bg-emerald-500 text-slate-950 font-medium";
                    }

                    return (
                        <button
                            key={filter}
                            onClick={()=>{
                                setStatusFilter(filter);
                                setMessage('');
                            }}
                            className={`px-3 py-1.5 rounded text-xs cursor-pointer ${btnClass}`}
                        >
                            {filter}
                        </button>
                    );
                })}
            </div>

            {errorBox}
            {messageBox}
            {listContent}
        </div>
    );
}

export default AdminPage;