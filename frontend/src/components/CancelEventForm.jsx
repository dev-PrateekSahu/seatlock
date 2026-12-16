import api from "../api/client";
import { useState } from "react";
import {
    Ban,
    AlertTriangle,
    Loader2,
    AlertCircle,
    CheckCircle2,
} from "lucide-react";

function CancelEventForm({ events = [], onSuccess }) {
    const [eventId, setEventId] = useState("");
    const [confirming, setConfirming] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const activeEvents = events.filter((ev) => ev.status === "ACTIVE");

    let selectedEvent = null;
    for (let i = 0; i < activeEvents.length; i++) {
        if (String(activeEvents[i].id) === String(eventId)) {
            selectedEvent = activeEvents[i];
            break;
        }
    }

    function handleInitialSubmit(e) {
        e.preventDefault();
        if (!eventId) {
            return;
        }
        setError("");
        setMessage("");
        setConfirming(true);
    }

    async function handleConfirmCancel() {
        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await api.patch(`/events/${eventId}/cancel`);
            setMessage(
                `Event #${eventId} cancelled (${response.data.cancelled_bookings} bookings cancelled).`
            );
            setEventId("");
            setConfirming(false);
            if (onSuccess) {
                onSuccess();
            }
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Unable to cancel the event");
            }
            setConfirming(false);
        } finally {
            setLoading(false);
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

    let actionArea = (
        <button
            type="submit"
            disabled={loading || !eventId}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500/15 text-red-300 border border-red-500/30 text-sm font-semibold hover:bg-red-500/25 disabled:opacity-50 transition cursor-pointer"
        >
            <Ban className="w-4 h-4" />
            <span>Cancel Event</span>
        </button>
    );

    if (confirming && selectedEvent) {
        let confirmLabel = "Yes, Cancel Event";
        let confirmIcon = <Ban className="w-4 h-4" />;
        if (loading) {
            confirmLabel = "Cancelling...";
            confirmIcon = <Loader2 className="w-4 h-4 animate-spin" />;
        }

        actionArea = (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-xs text-red-200">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <p>
                        Are you sure you want to cancel{" "}
                        <span className="font-semibold text-slate-100">
                            #{selectedEvent.id} {selectedEvent.title}
                        </span>
                        ? All existing bookings for this event will also be cancelled.
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={handleConfirmCancel}
                        disabled={loading}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500 text-slate-950 text-xs font-semibold hover:bg-red-400 disabled:opacity-50 transition cursor-pointer"
                    >
                        {confirmIcon}
                        <span>{confirmLabel}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setConfirming(false);
                        }}
                        disabled={loading}
                        className="px-4 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700 disabled:opacity-50 transition cursor-pointer"
                    >
                        Keep
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                    <Ban className="w-4 h-4" />
                </span>
                <div>
                    <h2 className="text-base font-semibold text-slate-100">Cancel Event</h2>
                    <p className="text-xs text-slate-400">
                        Marks an event cancelled and voids its active bookings.
                    </p>
                </div>
            </div>

            <form onSubmit={handleInitialSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                        Select Active Event
                    </label>
                    <select
                        value={eventId}
                        onChange={(e) => {
                            setEventId(e.target.value);
                            setConfirming(false);
                        }}
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500/40 focus:border-red-500/50 transition"
                    >
                        <option value="">Choose an active event...</option>
                        {activeEvents.map((ev) => (
                            <option key={ev.id} value={ev.id}>
                                #{ev.id} — {ev.title}
                            </option>
                        ))}
                    </select>
                </div>

                {errorBox}
                {messageBox}
                {actionArea}
            </form>
        </div>
    );
}

export default CancelEventForm;