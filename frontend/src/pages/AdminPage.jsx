import api from "../api/client";
import { useState, useEffect, useCallback } from "react";
import {
    ShieldCheck,
    Check,
    X,
    Clock,
    Mail,
    AlertCircle,
    CheckCircle2,
    Loader2,
    Inbox,
} from "lucide-react";

const STATUS_FILTERS = ["PENDING", "APPROVED", "REJECTED", "ALL"];

function getStatusBadgeClass(status) {
    if (status === "APPROVED") {
        return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    }
    if (status === "REJECTED") {
        return "bg-red-500/15 text-red-300 border-red-500/30";
    }
    return "bg-amber-500/15 text-amber-300 border-amber-500/30";
}

function AdminPage() {
    const [statusFilter, setStatusFilter] = useState("PENDING");
    const [requests, setRequests] = useState([]);
    const [notes, setNotes] = useState({});
    const [loading, setLoading] = useState(true);
    const [reviewingId, setReviewingId] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const refreshRequests = useCallback(async (filter) => {
        setError("");
        try {
            let url = "/organizer-requests";
            if (filter !== "ALL") {
                url = `/organizer-requests?status=${filter}`;
            }

            const response = await api.get(url);
            setRequests(response.data.requests || []);
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Unable to load organizer requests");
            }
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadRequests() {
            setLoading(true);
            setError("");

            try {
                let url = "/organizer-requests";
                if (statusFilter !== "ALL") {
                    url = `/organizer-requests?status=${statusFilter}`;
                }

                const response = await api.get(url);
                if (!cancelled) {
                    setRequests(response.data.requests || []);
                }
            } catch (err) {
                if (!cancelled) {
                    if (err.response?.data?.error) {
                        setError(err.response.data.error);
                    } else {
                        setError("Unable to load organizer requests");
                    }
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadRequests();

        return () => {
            cancelled = true;
        };
    }, [statusFilter]);

    function handleNoteChange(requestId, value) {
        setNotes((prev) => ({
            ...prev,
            [requestId]: value,
        }));
    }

    async function handleReview(requestId, decision) {
        setReviewingId(requestId);
        setError("");
        setMessage("");

        try {
            const payload = { status: decision };
            const rawNote = notes[requestId];
            if (rawNote && rawNote.trim()) {
                payload.admin_note = rawNote.trim();
            }

            await api.patch(`/organizer-requests/${requestId}/review`, payload);
            setMessage(`Request #${requestId} marked as ${decision}.`);
            handleNoteChange(requestId, "");
            await refreshRequests(statusFilter);
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Unable to review request");
            }
        } finally {
            setReviewingId(null);
        }
    }

    let errorBox = null;
    if (error) {
        errorBox = (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-300">
                <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setError("");
                    }}
                    className="text-red-300/70 hover:text-red-200 cursor-pointer"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>
        );
    }

    let messageBox = null;
    if (message) {
        messageBox = (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 flex items-center justify-between gap-3 text-sm text-emerald-300">
                <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{message}</span>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setMessage("");
                    }}
                    className="text-emerald-300/70 hover:text-emerald-200 cursor-pointer"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>
        );
    }

    let listContent = null;
    if (loading) {
        listContent = (
            <div className="space-y-4 animate-pulse">
                <div className="h-36 rounded-2xl bg-slate-900/70 border border-slate-800/80" />
                <div className="h-36 rounded-2xl bg-slate-900/70 border border-slate-800/80" />
            </div>
        );
    } else if (requests.length === 0) {
        listContent = (
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 py-14 px-6 flex flex-col items-center text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-slate-800/80 flex items-center justify-center text-slate-400">
                    <Inbox className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-200">All caught up</h3>
                <p className="text-sm text-slate-400">
                    No organizer requests found under <span className="font-mono text-slate-300">{statusFilter}</span>.
                </p>
            </div>
        );
    } else {
        listContent = (
            <div className="space-y-4">
                {requests.map((req) => {
                    const isReviewing = reviewingId === req.id;

                    let reviewControls = null;
                    if (req.status === "PENDING") {
                        let noteValue = "";
                        if (notes[req.id]) {
                            noteValue = notes[req.id];
                        }

                        let approveIcon = <Check className="w-4 h-4" />;
                        if (isReviewing) {
                            approveIcon = <Loader2 className="w-4 h-4 animate-spin" />;
                        }

                        reviewControls = (
                            <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row gap-3">
                                <input
                                    type="text"
                                    placeholder="Add an optional note for the applicant..."
                                    value={noteValue}
                                    onChange={(e) => {
                                        handleNoteChange(req.id, e.target.value);
                                    }}
                                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                                />

                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            handleReview(req.id, "APPROVED");
                                        }}
                                        disabled={isReviewing}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
                                    >
                                        {approveIcon}
                                        Approve
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            handleReview(req.id, "REJECTED");
                                        }}
                                        disabled={isReviewing}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/15 text-red-300 border border-red-500/30 text-sm font-semibold hover:bg-red-500/25 disabled:opacity-50 transition cursor-pointer"
                                    >
                                        <X className="w-4 h-4" />
                                        Reject
                                    </button>
                                </div>
                            </div>
                        );
                    }

                    let existingNoteBox = null;
                    if (req.status !== "PENDING" && req.admin_note) {
                        existingNoteBox = (
                            <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-300">
                                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-2">
                                    Admin Note
                                </span>
                                {req.admin_note}
                            </div>
                        );
                    }

                    return (
                        <article
                            key={req.id}
                            className="p-5 sm:p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 space-y-4"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2.5">
                                        <h2 className="text-lg font-semibold text-slate-100">
                                            {req.organization_name}
                                        </h2>
                                        <span className="text-xs font-mono text-slate-500">
                                            #{req.id}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-400 flex items-center gap-1.5">
                                        <Mail className="w-3.5 h-3.5 text-slate-500" />
                                        <span>
                                            {req.user_name} ({req.user_email})
                                        </span>
                                    </p>
                                </div>

                                <span
                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusBadgeClass(req.status)}`}
                                >
                                    {req.status}
                                </span>
                            </div>

                            <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/50 border border-slate-800/60 rounded-xl p-3.5">
                                {req.reason}
                            </p>

                            {existingNoteBox}

                            <p className="text-xs text-slate-500 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" />
                                Submitted {new Date(req.created_at).toLocaleString("en-IN")}
                            </p>

                            {reviewControls}
                        </article>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
                        <ShieldCheck className="w-7 h-7 text-violet-400" />
                        Organizer Requests
                    </h1>
                    <p className="text-sm text-slate-400">
                        Review incoming organizer applications and approve or reject access.
                    </p>
                </div>

                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 self-start">
                    {STATUS_FILTERS.map((filter) => {
                        let btnClass =
                            "px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer";
                        if (statusFilter === filter) {
                            btnClass =
                                "px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-slate-950 shadow-sm cursor-pointer";
                        }

                        return (
                            <button
                                key={filter}
                                type="button"
                                onClick={() => {
                                    setStatusFilter(filter);
                                    setMessage("");
                                }}
                                className={btnClass}
                            >
                                {filter}
                            </button>
                        );
                    })}
                </div>
            </div>

            {errorBox}
            {messageBox}
            {listContent}
        </div>
    );
}

export default AdminPage;