import api from "../api/client";
import { useState } from "react";
import {
    LayoutGrid,
    Loader2,
    AlertCircle,
    CheckCircle2,
} from "lucide-react";

function GenerateSeatsForm({ events = [], onSuccess }) {
    const [eventId, setEventId] = useState("");
    const [rows, setRows] = useState("");
    const [seatsPerRow, setSeatsPerRow] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const activeEvents = events.filter((ev) => ev.status !== "CANCELLED");

    async function handleGenerateSeat(e) {
        e.preventDefault();
        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await api.post(`/events/${eventId}/seats/generate`, {
                rows: Number(rows),
                seatsPerRow: Number(seatsPerRow),
            });
            setMessage(`Generated ${response.data.count} seats for Event #${eventId}!`);
            setRows("");
            setSeatsPerRow("");
            setEventId("");
            if (onSuccess) {
                onSuccess();
            }
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Unable to generate seats for the event");
            }
        } finally {
            setLoading(false);
        }
    }

    const numRows = Number(rows);
    const numCols = Number(seatsPerRow);
    let previewBox = null;
    if (numRows >= 1 && numRows <= 26 && numCols >= 1 && numCols <= 50) {
        const lastRowChar = String.fromCharCode(64 + numRows);
        const total = numRows * numCols;
        previewBox = (
            <div className="rounded-xl bg-slate-950/90 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-400">Layout preview</span>
                <span className="font-mono font-semibold text-emerald-300">
                    {total} seats (A–{lastRowChar}, 1–{numCols})
                </span>
            </div>
        );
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
            <LayoutGrid className="w-4 h-4" />
            <span>Generate Seats</span>
        </>
    );
    if (loading) {
        buttonContent = (
            <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating...</span>
            </>
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <LayoutGrid className="w-4 h-4" />
                </span>
                <div>
                    <h2 className="text-base font-semibold text-slate-100">Generate Seats</h2>
                    <p className="text-xs text-slate-400">
                        Build the row-by-column seat grid for an event.
                    </p>
                </div>
            </div>

            <form onSubmit={handleGenerateSeat} className="space-y-4">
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                    >
                        <option value="">Choose an active event...</option>
                        {activeEvents.map((ev) => (
                            <option key={ev.id} value={ev.id}>
                                #{ev.id} — {ev.title}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-300">
                            Rows (1–26)
                        </label>
                        <input
                            type="number"
                            value={rows}
                            min={1}
                            max={26}
                            placeholder="e.g., 5"
                            onChange={(e) => {
                                setRows(e.target.value);
                            }}
                            required
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-300">
                            Seats / Row (1–50)
                        </label>
                        <input
                            type="number"
                            value={seatsPerRow}
                            min={1}
                            max={50}
                            placeholder="e.g., 8"
                            onChange={(e) => {
                                setSeatsPerRow(e.target.value);
                            }}
                            required
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                        />
                    </div>
                </div>

                {previewBox}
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

export default GenerateSeatsForm;