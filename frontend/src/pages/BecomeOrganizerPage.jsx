import api from "../api/client";
import { useState, useEffect, useCallback } from "react";
import {
    Sparkles,
    Building2,
    FileText,
    Send,
    Loader2,
    AlertCircle,
    CheckCircle2,
    Clock,
} from "lucide-react";

function getStatusBadgeClass(status) {
    if (status === "APPROVED") {
        return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    }
    if (status === "REJECTED") {
        return "bg-red-500/15 text-red-300 border-red-500/30";
    }
    return "bg-amber-500/15 text-amber-300 border-amber-500/30";
}

function BecomeOrganizerPage() {
    const [organizationName, setOrganizationName] = useState("");
    const [reason, setReason] = useState("");
    const [requests, setRequests] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const refreshMyRequests = useCallback(async () => {
        try {
            const response = await api.get("/organizer-requests/me");
            setRequests(response.data.requests || []);
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Unable to load your requests");
            }
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadInitialRequests() {
            setLoadingList(true);
            try {
                const response = await api.get("/organizer-requests/me");
                if (!cancelled) {
                    setRequests(response.data.requests || []);
                }
            } catch (err) {
                if (!cancelled) {
                    if (err.response?.data?.error) {
                        setError(err.response.data.error);
                    } else {
                        setError("Unable to load your requests");
                    }
                }
            } finally {
                if (!cancelled) {
                    setLoadingList(false);
                }
            }
        }

        loadInitialRequests();

        return () => {
            cancelled = true;
        };
    }, []);

    async function handleSubmit(e) {
        e.preventDefault();
        setSubmitting(true);
        setError("");
        setMessage("");

        try {
            await api.post("/organizer-requests", {
                organization_name: organizationName,
                reason: reason,
            });
            setMessage("Organizer request submitted! An admin will review it shortly.");
            setOrganizationName("");
            setReason("");
            await refreshMyRequests();
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Unable to submit organizer request");
            }
        } finally {
            setSubmitting(false);
        }
    }

    let errorBox = null;
    if (error) {
        errorBox = (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 flex items-center gap-2.5 text-sm text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
            </div>
        );
    }

    let messageBox = null;
    if (message) {
        messageBox = (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 flex items-center gap-2.5 text-sm text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message}</span>
            </div>
        );
    }

    let buttonContent = (
        <>
            <Send className="w-4 h-4" />
            <span>Submit Request</span>
        </>
    );
    if (submitting) {
        buttonContent = (
            <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Submitting...</span>
            </>
        );
    }

    let requestsContent = null;
    if (loadingList) {
        requestsContent = (
            <div className="space-y-3 animate-pulse">
                <div className="h-24 rounded-xl bg-slate-800/70" />
                <div className="h-24 rounded-xl bg-slate-800/70" />
            </div>
        );
    } else if (requests.length === 0) {
        requestsContent = (
            <div className="py-10 text-center space-y-2 rounded-xl bg-slate-950/50 border border-slate-800/60">
                <p className="text-sm font-medium text-slate-300">No applications yet</p>
                <p className="text-xs text-slate-500">
                    Submit the form on the left to request Organizer access.
                </p>
            </div>
        );
    } else {
        requestsContent = (
            <div className="space-y-3">
                {requests.map((req) => {
                    let adminNoteBox = null;
                    if (req.admin_note) {
                        adminNoteBox = (
                            <div className="rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-300">
                                <span className="font-semibold text-slate-400">Admin note: </span>
                                {req.admin_note}
                            </div>
                        );
                    }

                    let reloginHint = null;
                    if (req.status === "APPROVED") {
                        reloginHint = (
                            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>
                                    Approved! Log out and sign back in to activate your Organizer dashboard.
                                </span>
                            </div>
                        );
                    }

                    return (
                        <div
                            key={req.id}
                            className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <h3 className="font-semibold text-slate-100">
                                    {req.organization_name}
                                </h3>
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${getStatusBadgeClass(req.status)}`}
                                >
                                    {req.status}
                                </span>
                            </div>

                            <p className="text-sm text-slate-300 leading-relaxed">{req.reason}</p>
                            {adminNoteBox}
                            {reloginHint}

                            <p className="text-xs text-slate-500 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" />
                                Submitted {new Date(req.created_at).toLocaleString("en-IN")}
                            </p>
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
                    Become an Organizer
                </h1>
                <p className="text-sm text-slate-400">
                    Host your own events, configure seat maps, and manage bookings on SeatLock.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="rounded-2xl bg-slate-900/70 border border-slate-800/80 p-6 space-y-5">
                    <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                            <Sparkles className="w-4 h-4" />
                        </span>
                        <div>
                            <h2 className="text-base font-semibold text-slate-100">
                                Organizer Application
                            </h2>
                            <p className="text-xs text-slate-400">
                                Tell us a bit about your organization and events.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="block text-xs font-medium text-slate-300">
                                Organization Name
                            </label>
                            <div className="relative">
                                <Building2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={organizationName}
                                    onChange={(e) => {
                                        setOrganizationName(e.target.value);
                                    }}
                                    placeholder="e.g., Codame IIIT Bhopal"
                                    required
                                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-xs font-medium text-slate-300">
                                Reason & Event Plans
                            </label>
                            <div className="relative">
                                <FileText className="w-4 h-4 text-slate-500 absolute left-3.5 top-3 pointer-events-none" />
                                <textarea
                                    rows={4}
                                    value={reason}
                                    onChange={(e) => {
                                        setReason(e.target.value);
                                    }}
                                    placeholder="Describe the type of events you plan to host..."
                                    required
                                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition resize-none"
                                />
                            </div>
                        </div>

                        {errorBox}
                        {messageBox}

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
                        >
                            {buttonContent}
                        </button>
                    </form>
                </div>

                <div className="rounded-2xl bg-slate-900/70 border border-slate-800/80 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold text-slate-100">My Requests</h2>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300">
                            {requests.length}
                        </span>
                    </div>
                    {requestsContent}
                </div>
            </div>
        </div>
    );
}

export default BecomeOrganizerPage;