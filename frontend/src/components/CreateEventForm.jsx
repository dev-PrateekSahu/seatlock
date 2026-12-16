import api from "../api/client";
import { useState } from "react";
import {
    PlusCircle,
    Type,
    MapPin,
    Calendar,
    Loader2,
    AlertCircle,
    CheckCircle2,
} from "lucide-react";

function CreateEventForm({ onSuccess }) {
    const [title, setTitle] = useState("");
    const [venue, setVenue] = useState("");
    const [eventDate, setEventDate] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function handleCreateEvent(e) {
        e.preventDefault();
        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await api.post("/events", {
                title,
                venue,
                event_date: new Date(eventDate).toISOString(),
            });
            setMessage(`Event #${response.data.event.id} created! You can now generate its seats.`);
            setTitle("");
            setVenue("");
            setEventDate("");
            if (onSuccess) {
                onSuccess();
            }
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Unable to create the event");
            }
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

    let buttonContent = (
        <>
            <PlusCircle className="w-4 h-4" />
            <span>Create Event</span>
        </>
    );
    if (loading) {
        buttonContent = (
            <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating...</span>
            </>
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <PlusCircle className="w-4 h-4" />
                </span>
                <div>
                    <h2 className="text-base font-semibold text-slate-100">Create Event</h2>
                    <p className="text-xs text-slate-400">Publish a new event listing.</p>
                </div>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-4">
                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">Title</label>
                    <div className="relative">
                        <Type className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => {
                                setTitle(e.target.value);
                            }}
                            placeholder="e.g., Coldplay Live in Mumbai"
                            required
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">Venue</label>
                    <div className="relative">
                        <MapPin className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={venue}
                            onChange={(e) => {
                                setVenue(e.target.value);
                            }}
                            placeholder="e.g., Ravindra Bhavan, Bhopal"
                            required
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                        Date & Time
                    </label>
                    <div className="relative">
                        <Calendar className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="datetime-local"
                            value={eventDate}
                            onChange={(e) => {
                                setEventDate(e.target.value);
                            }}
                            required
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                        />
                    </div>
                </div>

                {errorBox}
                {messageBox}

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
                >
                    {buttonContent}
                </button>
            </form>
        </div>
    );
}

export default CreateEventForm;