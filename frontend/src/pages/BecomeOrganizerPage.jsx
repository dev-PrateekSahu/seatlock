import api from "../api/client";
import { useState, useEffect } from "react";

function getStatusBadgeClass(status){
    if(status === "APPROVED"){
        return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
    }
    if(status === "REJECTED"){
        return "bg-red-500/20 text-red-300 border border-red-500/40";
    }
    return "bg-amber-500/20 text-amber-300 border border-amber-500/40";
}

function BecomeOrganizerPage(){
    const [organizationName,setOrganizationName] = useState('');
    const [reason,setReason] = useState('');
    const [requests,setRequests] = useState([]);
    const [loadingList,setLoadingList] = useState(true);
    const [submitting,setSubmitting] = useState(false);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');

    async function fetchMyRequests(){
        setLoadingList(true);
        try{
            const response = await api.get("/organizer-requests/me");
            setRequests(response.data.requests);
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to load your requests");
            }
        }finally{
            setLoadingList(false);
        }
    }

    useEffect(()=>{
        fetchMyRequests();
    },[]);

    async function handleSubmit(e){
        e.preventDefault();
        setSubmitting(true);
        setError('');
        setMessage('');

        try{
            await api.post("/organizer-requests",{
                organization_name: organizationName,
                reason: reason
            });
            setMessage("Organizer request submitted!");
            setOrganizationName('');
            setReason('');
            fetchMyRequests();
        }catch(err){
            if(err.response?.data?.error){
                setError(err.response.data.error);
            }else{
                setError("Unable to submit organizer request");
            }
        }finally{
            setSubmitting(false);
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

    let buttonText = "Submit Request";
    if(submitting){
        buttonText = "Submitting...";
    }

    let requestsContent = null;
    if(loadingList){
        requestsContent = <p className="text-sm text-slate-400">Loading your requests...</p>;
    }else if(requests.length === 0){
        requestsContent = <p className="text-sm text-slate-400">You haven't submitted any requests yet.</p>;
    }else{
        requestsContent = (
            <div className="space-y-3">
                {requests.map((req)=>{
                    let adminNoteBox = null;
                    if(req.admin_note){
                        adminNoteBox = (
                            <p className="text-sm text-slate-300">
                                <span className="text-slate-400">Admin Note: </span>
                                {req.admin_note}
                            </p>
                        );
                    }

                    let reloginHint = null;
                    if(req.status === "APPROVED"){
                        reloginHint = (
                            <p className="text-xs text-emerald-400">
                                Approved! Log out and log back in to activate Organizer access.
                            </p>
                        );
                    }

                    return (
                        <div key={req.id} className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="font-semibold text-slate-100">{req.organization_name}</h3>
                                <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(req.status)}`}>
                                    {req.status}
                                </span>
                            </div>

                            <p className="text-sm text-slate-300">{req.reason}</p>
                            {adminNoteBox}
                            {reloginHint}

                            <p className="text-xs text-slate-500">
                                Submitted: {new Date(req.created_at).toLocaleString()}
                            </p>
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-100">Become an Organizer</h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="p-5 rounded-lg bg-slate-900/50 border border-slate-800 space-y-4">
                    <h2 className="text-lg font-semibold text-slate-100">Apply for Organizer Role</h2>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1">
                            <label className="block text-sm text-slate-300">Organization Name</label>
                            <input type="text" value={organizationName} onChange={(e)=>{
                                setOrganizationName(e.target.value)
                            }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                        </div>

                        <div className="space-y-1">
                            <label className="block text-sm text-slate-300">Reason</label>
                            <textarea rows={4} value={reason} onChange={(e)=>{
                                setReason(e.target.value)
                            }} required className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-100" />
                        </div>

                        {errorBox}
                        {messageBox}

                        <button type="submit" disabled={submitting} className="w-full py-2 rounded bg-emerald-500 text-slate-950 font-medium hover:bg-emerald-400 disabled:opacity-50">
                            {buttonText}
                        </button>
                    </form>
                </div>

                <div className="p-5 rounded-lg bg-slate-900/50 border border-slate-800 space-y-4">
                    <h2 className="text-lg font-semibold text-slate-100">My Requests</h2>
                    {requestsContent}
                </div>
            </div>
        </div>
    );
}

export default BecomeOrganizerPage;