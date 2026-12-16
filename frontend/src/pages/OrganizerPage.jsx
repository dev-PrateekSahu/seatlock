import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router";
import { LayoutDashboard, RefreshCw, ExternalLink, Calendar } from "lucide-react";
import api from "../api/client";
import CreateEventForm from "../components/CreateEventForm.jsx";
import GenerateSeatsForm from "../components/GenerateSeatsForm.jsx";
import UpdateEventForm from "../components/UpdateEventForm.jsx";
import CancelEventForm from "../components/CancelEventForm.jsx";

function OrganizerPage() {
    const [events, setEvents] = useState([]);
    const [loadingEvents, setLoadingEvents] = useState(true);

    const refreshEvents = useCallback(async () => {
        setLoadingEvents(true);
        try {
            const response = await api.get("/events");
            setEvents(response.data.events || []);
        } catch {
            // Keep existing list if refresh fails
        } finally {
            setLoadingEvents(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadInitialEvents() {
            setLoadingEvents(true);
            try {
                const response = await api.get("/events");
                if (!cancelled) {
                    setEvents(response.data.events || []);
                }
            } catch {
                // Keep empty state if initial load fails
            } finally {
                if (!cancelled) {
                    setLoadingEvents(false);
                }
            }
        }

        loadInitialEvents();

        return () => {
            cancelled = true;
        };
    }, []);

    let activeCount = 0;
    for (let i = 0; i < events.length; i++) {
        if (events[i].status === "ACTIVE") {
            activeCount += 1;
        }
    }

    let eventsStrip = null;
    if (loadingEvents && events.length === 0) {
        eventsStrip = (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse">
                <div className="h-16 rounded-xl bg-slate-900/70 border border-slate-800/80" />
                <div className="h-16 rounded-xl bg-slate-900/70 border border-slate-800/80" />
                <div className="h-16 rounded-xl bg-slate-900/70 border border-slate-800/80" />
            </div>
        );
    } else if (events.length === 0) {
        eventsStrip = (
            <div className="rounded-xl bg-slate-900/50 border border-slate-800/80 px-4 py-3 text-sm text-slate-400">
                No events exist yet. Create your first event below and then generate its seats.
            </div>
        );
    } else {
        eventsStrip = (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {events.map((ev) => {
                    let badgeClass = "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
                    if (ev.status === "CANCELLED") {
                        badgeClass = "bg-red-500/10 text-red-300 border-red-500/30";
                    }

                    return (
                        <div
                            key={ev.id}
                            className="rounded-xl bg-slate-900/70 border border-slate-800/80 px-4 py-3 flex items-center justify-between gap-3"
                        >
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-mono text-slate-500">
                                        #{ev.id}
                                    </span>
                                    <p className="text-sm font-semibold text-slate-100 truncate">
                                        {ev.title}
                                    </p>
                                </div>
                                <p className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                                    <Calendar className="w-3 h-3 text-slate-500 shrink-0" />
                                    {new Date(ev.event_date).toLocaleDateString("en-IN", {
                                        day: "numeric",
                                        month: "short",
                                        year: "numeric",
                                    })}
                                </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeClass}`}
                                >
                                    {ev.status}
                                </span>
                                <Link
                                    to={`/events/${ev.id}`}
                                    state={{ event: ev }}
                                    title="Open seat map"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-slate-800 transition"
                                >
                                    <ExternalLink className="w-4 h-4" />
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    }

    let refreshIconClass = "w-3.5 h-3.5";
    if (loadingEvents) {
        refreshIconClass = "w-3.5 h-3.5 animate-spin";
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
                        <LayoutDashboard className="w-7 h-7 text-emerald-400" />
                        Organizer Portal
                    </h1>
                    <p className="text-sm text-slate-400">
                        Create events, generate seating layouts, and manage active listings.
                    </p>
                </div>

                <div className="flex items-center gap-3 self-start sm:self-auto">
                    <span className="text-xs font-medium text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-full">
                        {activeCount} active · {events.length} total
                    </span>
                    <button
                        type="button"
                        onClick={refreshEvents}
                        disabled={loadingEvents}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-slate-100 hover:border-slate-700 disabled:opacity-50 transition cursor-pointer"
                    >
                        <RefreshCw className={refreshIconClass} />
                        Refresh
                    </button>
                </div>
            </div>

            <section className="space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Current Events
                </h2>
                {eventsStrip}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80">
                    <CreateEventForm onSuccess={refreshEvents} />
                </div>

                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80">
                    <GenerateSeatsForm events={events} onSuccess={refreshEvents} />
                </div>

                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80">
                    <UpdateEventForm events={events} onSuccess={refreshEvents} />
                </div>

                <div className="p-6 rounded-2xl bg-slate-900/70 border border-red-500/20">
                    <CancelEventForm events={events} onSuccess={refreshEvents} />
                </div>
            </div>
        </div>
    );
}

export default OrganizerPage;