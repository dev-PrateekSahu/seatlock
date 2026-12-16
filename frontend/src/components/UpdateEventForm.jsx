import api from "../api/client";
import { useState } from "react";
import {
    Pencil,
    Type,
    MapPin,
    Calendar,
    Loader2,
    AlertCircle,
    CheckCircle2,
} from "lucide-react";

function UpdateEventForm({ events = [], onSuccess }) {
    const [eventId, setEventId] = useState("");
    const [title, setTitle] = useState("");
    const [venue, setVenue] = useState("");
    const [eventDate, setEventDate] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    let selectedEvent = null;
    for (let i = 0; i < events.length; i++) {
        if (String(events[i].id) === String(eventId)) {
            selectedEvent = events[i];
            break;
        }
    }

    async function handleUpdateEvent(e) {
        e.preventDefault();
        setError("");
        setMessage("");

        const payload = {};
        if (title.trim()) {
            payload.title = title.trim();
        }
        if (venue.trim()) {
            payload.venue = venue.trim();
        }
        if (eventDate) {
            payload.event_date = new Date(eventDate).toISOString();
        }

        if (Object.keys(payload).length === 0) {
            setError("Enter at least one field to update.");
            return;
        }

        setLoading(true);

        try {
            const response = await api.patch(`/events/${eventId}`, payload);
            setMessage(`Event #${response.data.event.id} updated!`);
            setEventId("");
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
                setError("Unable to update the event");
            }
        } finally {
            setLoading(false);
        }
    }

    let titlePlaceholder = "Leave blank to keep current title";
    let venuePlaceholder = "Leave blank to keep current venue";
    if (selectedEvent) {
        titlePlaceholder = `Current: ${selectedEvent.title}`;
        venuePlaceholder = `Current: ${selectedEvent.venue}`;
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
            <Pencil className="w-4 h-4" />
            <span>Update Event</span>
        </>
    );
    if (loading) {
        buttonContent = (
            <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Updating...</span>
            </>
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
                    <Pencil className="w-4 h-4" />
                </span>
                <div>
                    <h2 className="text-base font-semibold text-slate-100">Update Event</h2>
                    <p className="text-xs text-slate-400">
                        Edit the title, venue, or schedule of an existing event.
                    </p>
                </div>
            </div>

            <form onSubmit={handleUpdateEvent} className="space-y-4">
                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                        Select Event
                    </label>
                    <select
                        value={eventId}
                        onChange={(e) => {
                            setEventId(e.target.value);
                        }}
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/50 transition"
                    >
                        <option value="">Choose an event to update...</option>
                        {events.map((ev) => (
                            <option key={ev.id} value={ev.id}>
                                #{ev.id} — {ev.title} ({ev.status})
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                        New Title (optional)
                    </label>
                    <div className="relative">
                        <Type className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => {
                                setTitle(e.target.value);
                            }}
                            placeholder={titlePlaceholder}
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/50 transition"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                        New Venue (optional)
                    </label>
                    <div className="relative">
                        <MapPin className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={venue}
                            onChange={(e) => {
                                setVenue(e.target.value);
                            }}
                            placeholder={venuePlaceholder}
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/50 transition"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                        New Date & Time (optional)
                    </label>
                    <div className="relative">
                        <Calendar className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="datetime-local"
                            value={eventDate}
                            onChange={(e) => {
                                setEventDate(e.target.value);
                            }}
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/50 transition"
                        />
                    </div>
                </div>

                {errorBox}
                {messageBox}

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold hover:bg-sky-400 disabled:opacity-50 transition cursor-pointer"
                >
                    {buttonContent}
                </button>
            </form>
        </div>
    );
}

export default UpdateEventForm;