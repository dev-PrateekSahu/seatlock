import api from "../api/client";
import { Link } from "react-router";
import { useEffect, useState } from "react";
import {
    Search,
    X,
    MapPin,
    Clock,
    ArrowRight,
    CalendarX,
    AlertCircle,
    RefreshCw,
} from "lucide-react";

const STATUS_OPTIONS = [
    { value: "ALL", label: "All" },
    { value: "ACTIVE", label: "Active" },
    { value: "CANCELLED", label: "Cancelled" },
];

function getDateParts(isoString) {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) {
        return { month: "TBA", day: "--", fullTime: "Date TBA" };
    }
    const month = d.toLocaleString("en-IN", { month: "short" }).toUpperCase();
    const day = String(d.getDate()).padStart(2, "0");
    const fullTime = d.toLocaleString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
    return { month, day, fullTime };
}

function EventCardSkeleton() {
    return (
        <div className="rounded-xl bg-slate-900/70 border border-slate-800/80 p-5 space-y-4 animate-pulse">
            <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-14 rounded-lg bg-slate-800" />
                <div className="w-16 h-6 rounded-full bg-slate-800" />
            </div>
            <div className="space-y-2">
                <div className="h-5 w-3/4 rounded bg-slate-800" />
                <div className="h-4 w-1/2 rounded bg-slate-800/70" />
                <div className="h-4 w-2/3 rounded bg-slate-800/70" />
            </div>
            <div className="pt-3 border-t border-slate-800/80">
                <div className="h-9 w-full rounded-lg bg-slate-800" />
            </div>
        </div>
    );
}

function EventsPage() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;

        async function fetchEvents() {
            setLoading(true);
            setError("");

            try {
                let url = "/events";
                if (statusFilter !== "ALL") {
                    url += `?status=${statusFilter}`;
                }
                const response = await api.get(url);
                if (!cancelled) {
                    setEvents(response.data.events || []);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Could not load events");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        fetchEvents();

        return () => {
            cancelled = true;
        };
    }, [statusFilter, reloadKey]);

    const normalizedSearch = searchQuery.trim().toLowerCase();
    const filteredEvents = events.filter((event) => {
        if (!normalizedSearch) {
            return true;
        }
        const title = (event.title || "").toLowerCase();
        const venue = (event.venue || "").toLowerCase();
        return title.includes(normalizedSearch) || venue.includes(normalizedSearch);
    });

    function getFilterButtonClass(value) {
        const base = "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer";
        if (statusFilter === value) {
            return `${base} bg-emerald-500 text-slate-950 shadow-sm`;
        }
        return `${base} text-slate-400 hover:text-slate-100 hover:bg-slate-800`;
    }

    let clearSearchBtn = null;
    if (searchQuery) {
        clearSearchBtn = (
            <button
                type="button"
                onClick={() => {
                    setSearchQuery("");
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
            >
                <X className="w-4 h-4" />
            </button>
        );
    }

    let content = null;
    if (loading) {
        content = (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <EventCardSkeleton />
                <EventCardSkeleton />
                <EventCardSkeleton />
                <EventCardSkeleton />
                <EventCardSkeleton />
                <EventCardSkeleton />
            </div>
        );
    } else if (error) {
        content = (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-red-300">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <p className="text-sm font-medium">{error}</p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setReloadKey((k) => k + 1);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/20 text-red-200 hover:bg-red-500/30 transition cursor-pointer"
                >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                </button>
            </div>
        );
    } else if (filteredEvents.length === 0) {
        let emptyHint = "Check back soon for upcoming events.";
        let resetButton = null;
        if (searchQuery || statusFilter !== "ALL") {
            emptyHint = "No events match your current search or filter.";
            resetButton = (
                <button
                    type="button"
                    onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("ALL");
                    }}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                >
                    Reset Filters
                </button>
            );
        }

        content = (
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 py-14 px-6 flex flex-col items-center text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-slate-800/80 flex items-center justify-center text-slate-400">
                    <CalendarX className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                    <h3 className="text-base font-semibold text-slate-200">No events found</h3>
                    <p className="text-sm text-slate-400">{emptyHint}</p>
                </div>
                {resetButton}
            </div>
        );
    } else {
        content = (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredEvents.map((event) => {
                    const { month, day, fullTime } = getDateParts(event.event_date);
                    const isCancelled = event.status === "CANCELLED";

                    let badgeClass = "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
                    let dotClass = "bg-emerald-400";
                    let ctaClass = "bg-emerald-500/10 text-emerald-300 border-emerald-500/25 group-hover:bg-emerald-500 group-hover:text-slate-950";
                    let ctaText = "Select Seats";

                    if (isCancelled) {
                        badgeClass = "bg-red-500/10 text-red-300 border-red-500/30";
                        dotClass = "bg-red-400";
                        ctaClass = "bg-slate-800/80 text-slate-400 border-slate-700/80 group-hover:bg-slate-800 group-hover:text-slate-200";
                        ctaText = "View Details";
                    }

                    return (
                        <article
                            key={event.id}
                            className="group rounded-xl bg-slate-900/70 border border-slate-800/80 hover:border-slate-700 hover:bg-slate-900 transition flex flex-col justify-between p-5 gap-5 shadow-sm"
                        >
                            <div className="space-y-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="w-12 rounded-lg bg-slate-950 border border-slate-800 py-1.5 text-center shrink-0">
                                        <p className="text-[10px] font-bold tracking-wider text-emerald-400">
                                            {month}
                                        </p>
                                        <p className="text-lg font-bold leading-tight text-slate-100">
                                            {day}
                                        </p>
                                    </div>

                                    <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badgeClass}`}
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                                        {event.status}
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    <h2 className="text-lg font-semibold text-slate-100 leading-snug group-hover:text-emerald-300 transition">
                                        {event.title}
                                    </h2>

                                    <div className="space-y-1.5 text-sm text-slate-400">
                                        <p className="flex items-center gap-2">
                                            <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                                            <span className="truncate">{event.venue}</span>
                                        </p>
                                        <p className="flex items-center gap-2">
                                            <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                                            <span className="text-xs text-slate-400">{fullTime}</span>
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-800/80">
                                <Link
                                    to={`/events/${event.id}`}
                                    state={{ event }}
                                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition ${ctaClass}`}
                                >
                                    <span>{ctaText}</span>
                                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                                </Link>
                            </div>
                        </article>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
                        Upcoming Events
                    </h1>
                    <p className="text-sm text-slate-400">
                        Pick an event and lock your seats with a 5-minute live hold.
                    </p>
                </div>

                {!loading && !error && (
                    <span className="text-xs font-medium text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-full self-start sm:self-auto">
                        Showing {filteredEvents.length} of {events.length} events
                    </span>
                )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                        }}
                        placeholder="Search by event name or venue..."
                        className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                    />
                    {clearSearchBtn}
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 self-start">
                    {STATUS_OPTIONS.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                                setStatusFilter(opt.value);
                            }}
                            className={getFilterButtonClass(opt.value)}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>

            {content}
        </div>
    );
}

export default EventsPage;