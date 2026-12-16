import api from "../api/client";
import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router";
import {
    Ticket,
    MapPin,
    Clock,
    AlertCircle,
    CheckCircle2,
    X,
    Loader2,
    ArrowRight,
} from "lucide-react";

const FILTER_TABS = [
    { value: "ALL", label: "All" },
    { value: "ACTIVE", label: "Active" },
    { value: "CANCELLED", label: "Cancelled" },
];

function BookingSkeleton() {
    return (
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800/80 p-5 flex items-center gap-5 animate-pulse">
            <div className="w-20 h-20 rounded-xl bg-slate-800 shrink-0" />
            <div className="flex-1 space-y-2.5">
                <div className="h-5 w-1/2 rounded bg-slate-800" />
                <div className="h-4 w-1/3 rounded bg-slate-800/70" />
                <div className="h-3.5 w-1/4 rounded bg-slate-800/70" />
            </div>
        </div>
    );
}

function MyBookingsPage() {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [busyBookingId, setBusyBookingId] = useState(null);
    const [confirmingId, setConfirmingId] = useState(null);
    const [statusTab, setStatusTab] = useState("ALL");

    const refreshBookings = useCallback(async () => {
        setError("");
        try {
            const response = await api.get("/bookings/my");
            setBookings(response.data.bookings || []);
        } catch (err) {
            if (err.response?.data?.error) {
                setError(err.response.data.error);
            } else {
                setError("Could not load bookings");
            }
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadInitialBookings() {
            setLoading(true);
            setError("");
            try {
                const response = await api.get("/bookings/my");
                if (!cancelled) {
                    setBookings(response.data.bookings || []);
                }
            } catch (err) {
                if (!cancelled) {
                    if (err.response?.data?.error) {
                        setError(err.response.data.error);
                    } else {
                        setError("Could not load bookings");
                    }
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadInitialBookings();

        const timer = setInterval(() => {
            refreshBookings();
        }, 5000);

        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [refreshBookings]);

    async function handleCancelBooking(bookingId) {
        setBusyBookingId(bookingId);
        setConfirmingId(null);
        setActionError("");
        setActionMessage("");

        try {
            const response = await api.delete(`/bookings/${bookingId}`);
            setActionMessage(response.data.message || "Booking cancelled");
            await refreshBookings();
        } catch (err) {
            if (err.response?.data?.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError("Could not cancel booking");
            }
        } finally {
            setBusyBookingId(null);
        }
    }

    const filteredBookings = bookings.filter((booking) => {
        if (statusTab === "ALL") {
            return true;
        }
        if (statusTab === "CANCELLED") {
            return booking.booking_status === "CANCELLED";
        }
        return booking.booking_status !== "CANCELLED";
    });

    function getTabClass(value) {
        const base = "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer";
        if (statusTab === value) {
            return `${base} bg-emerald-500 text-slate-950 shadow-sm`;
        }
        return `${base} text-slate-400 hover:text-slate-100 hover:bg-slate-800`;
    }

    let feedbackBox = null;
    if (actionError) {
        feedbackBox = (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-300">
                <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{actionError}</span>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setActionError("");
                    }}
                    className="text-red-300/70 hover:text-red-200 cursor-pointer"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>
        );
    } else if (actionMessage) {
        feedbackBox = (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 flex items-center justify-between gap-3 text-sm text-emerald-300">
                <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{actionMessage}</span>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setActionMessage("");
                    }}
                    className="text-emerald-300/70 hover:text-emerald-200 cursor-pointer"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>
        );
    }

    let content = null;
    if (loading) {
        content = (
            <div className="space-y-4 max-w-3xl">
                <BookingSkeleton />
                <BookingSkeleton />
                <BookingSkeleton />
            </div>
        );
    } else if (error) {
        content = (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-5 flex items-center gap-3 text-red-300 max-w-3xl">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p className="text-sm font-medium">Error: {error}</p>
            </div>
        );
    } else if (bookings.length === 0) {
        content = (
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 py-14 px-6 max-w-3xl flex flex-col items-center text-center space-y-4">
                <div className="w-12 h-12 rounded-xl bg-slate-800/80 flex items-center justify-center text-slate-400">
                    <Ticket className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                    <h3 className="text-base font-semibold text-slate-200">No bookings yet</h3>
                    <p className="text-sm text-slate-400">
                        Browse upcoming events and reserve your seats to see your tickets here.
                    </p>
                </div>
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 transition"
                >
                    Browse Events
                    <ArrowRight className="w-4 h-4" />
                </Link>
            </div>
        );
    } else if (filteredBookings.length === 0) {
        content = (
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 py-10 px-6 max-w-3xl text-center space-y-2">
                <p className="text-sm font-medium text-slate-300">No bookings under this filter.</p>
                <button
                    type="button"
                    onClick={() => {
                        setStatusTab("ALL");
                    }}
                    className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                >
                    Show all bookings
                </button>
            </div>
        );
    } else {
        content = (
            <div className="space-y-4 max-w-3xl">
                {filteredBookings.map((booking) => {
                    const isCancelled = booking.booking_status === "CANCELLED";
                    const isBusy = busyBookingId === booking.booking_id;
                    const isConfirming = confirmingId === booking.booking_id;

                    let statusBadgeClass = "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
                    let stubClass = "bg-emerald-500/10 border-emerald-500/30 text-emerald-300";
                    let cardOpacity = "";

                    if (isCancelled) {
                        statusBadgeClass = "bg-slate-800 text-slate-400 border-slate-700";
                        stubClass = "bg-slate-800/70 border-slate-700 text-slate-500";
                        cardOpacity = "opacity-75";
                    }

                    let actionControls = null;
                    if (!isCancelled) {
                        if (isBusy) {
                            actionControls = (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 text-red-300 border border-red-500/30">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    Cancelling...
                                </span>
                            );
                        } else if (isConfirming) {
                            actionControls = (
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            handleCancelBooking(booking.booking_id);
                                        }}
                                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500 text-slate-950 hover:bg-red-400 transition cursor-pointer"
                                    >
                                        Confirm Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setConfirmingId(null);
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                                    >
                                        Keep
                                    </button>
                                </div>
                            );
                        } else {
                            actionControls = (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setConfirmingId(booking.booking_id);
                                    }}
                                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-red-500/10 text-red-300 border border-red-500/30 hover:bg-red-500/20 transition cursor-pointer"
                                >
                                    Cancel Booking
                                </button>
                            );
                        }
                    }

                    return (
                        <article
                            key={booking.booking_id}
                            className={`rounded-2xl bg-slate-900/70 border border-slate-800/80 overflow-hidden flex flex-col sm:flex-row ${cardOpacity}`}
                        >
                            {/* Ticket seat stub */}
                            <div className="sm:w-28 p-4 bg-slate-950/70 border-b sm:border-b-0 sm:border-r border-dashed border-slate-800 flex sm:flex-col items-center justify-between sm:justify-center gap-1.5 shrink-0">
                                <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                                    Seat
                                </span>
                                <span
                                    className={`px-3 py-1 rounded-lg border text-lg font-bold tracking-tight ${stubClass}`}
                                >
                                    {booking.seat_code}
                                </span>
                                <span className="text-[10px] font-mono text-slate-500">
                                    #{booking.booking_id}
                                </span>
                            </div>

                            {/* Ticket details */}
                            <div className="flex-1 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <h3 className="text-base font-semibold text-slate-100">
                                            {booking.event_title}
                                        </h3>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClass}`}
                                        >
                                            {booking.booking_status}
                                        </span>
                                    </div>

                                    <div className="space-y-1 text-xs text-slate-400">
                                        <p className="flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                            <span>{booking.venue}</span>
                                        </p>
                                        <p className="flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                            <span>
                                                {new Date(booking.event_date).toLocaleString("en-IN", {
                                                    weekday: "short",
                                                    day: "numeric",
                                                    month: "short",
                                                    year: "numeric",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                })}
                                            </span>
                                        </p>
                                    </div>
                                </div>

                                <div className="shrink-0">{actionControls}</div>
                            </div>
                        </article>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 max-w-3xl">
                <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
                        My Bookings
                    </h1>
                    <p className="text-sm text-slate-400">
                        View your confirmed tickets and manage active reservations.
                    </p>
                </div>

                {!loading && bookings.length > 0 && (
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 self-start">
                        {FILTER_TABS.map((tab) => (
                            <button
                                key={tab.value}
                                type="button"
                                onClick={() => {
                                    setStatusTab(tab.value);
                                }}
                                className={getTabClass(tab.value)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {feedbackBox}
            {content}
        </div>
    );
}

export default MyBookingsPage;