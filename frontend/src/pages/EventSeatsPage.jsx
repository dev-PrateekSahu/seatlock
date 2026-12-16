import api from "../api/client";
import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useLocation } from "react-router";
import {
    ArrowLeft,
    MapPin,
    Clock,
    ShoppingBag,
    CheckCircle2,
    AlertCircle,
    Trash2,
    X,
    Loader2,
    Lock,
    LogIn,
} from "lucide-react";

function getCurrentUserId() {
    const raw = localStorage.getItem("user");
    if (!raw) {
        return null;
    }
    try {
        const parsed = JSON.parse(raw);
        if (parsed.id) {
            return Number(parsed.id);
        }
        if (parsed.userId) {
            return Number(parsed.userId);
        }
        return null;
    } catch {
        return null;
    }
}

function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    const minStr = String(mins).padStart(2, "0");
    const secStr = String(secs).padStart(2, "0");
    return `${minStr}:${secStr}`;
}

function parseSeatCode(code) {
    const match = String(code || "").match(/^([A-Za-z]+)(\d+)$/);
    if (match) {
        return { row: match[1].toUpperCase(), num: Number(match[2]) };
    }
    return { row: "SEATS", num: 0 };
}

function groupSeatsByRow(seats) {
    const map = new Map();

    for (let i = 0; i < seats.length; i++) {
        const seat = seats[i];
        const parsed = parseSeatCode(seat.seat_code);
        if (!map.has(parsed.row)) {
            map.set(parsed.row, []);
        }
        map.get(parsed.row).push({ seat, num: parsed.num });
    }

    const rowKeys = Array.from(map.keys()).sort((a, b) => a.localeCompare(b));
    const grouped = [];

    for (let i = 0; i < rowKeys.length; i++) {
        const rowKey = rowKeys[i];
        const items = map.get(rowKey);
        items.sort((a, b) => {
            if (a.num !== b.num) {
                return a.num - b.num;
            }
            return String(a.seat.seat_code).localeCompare(String(b.seat.seat_code));
        });
        grouped.push({
            row: rowKey,
            seats: items.map((item) => item.seat),
        });
    }

    return grouped;
}

function EventSeatsPage() {
    const { eventId } = useParams();
    const location = useLocation();
    const passedEvent = location.state?.event || null;
    const currentUserId = getCurrentUserId();

    const [seats, setSeats] = useState([]);
    const [eventStatus, setEventStatus] = useState(passedEvent?.status || "");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [actionError, setActionError] = useState("");
    const [busySeat, setBusySeat] = useState("");
    const [cartBusy, setCartBusy] = useState(false);

    const [fetchedAt, setFetchedAt] = useState(0);
    const [now, setNow] = useState(0);

    const refreshSeats = useCallback(async () => {
        setError("");
        try {
            const response = await api.get(`/events/${eventId}/seats`);
            const timestamp = Date.now();
            setSeats(response.data.seats || []);
            setEventStatus(response.data.eventStatus || "");
            setFetchedAt(timestamp);
            setNow(timestamp);
        } catch (err) {
            setError(err.message || "Could not load seats");
        }
    }, [eventId]);

    useEffect(() => {
        let cancelled = false;

        async function loadInitialSeats() {
            setLoading(true);
            setError("");
            try {
                const response = await api.get(`/events/${eventId}/seats`);
                if (!cancelled) {
                    const timestamp = Date.now();
                    setSeats(response.data.seats || []);
                    setEventStatus(response.data.eventStatus || "");
                    setFetchedAt(timestamp);
                    setNow(timestamp);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Could not load seats");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadInitialSeats();

        const pollTimer = setInterval(() => {
            refreshSeats();
        }, 5000);

        const tickTimer = setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => {
            cancelled = true;
            clearInterval(pollTimer);
            clearInterval(tickTimer);
        };
    }, [eventId, refreshSeats]);

    function isHeldByMe(seat) {
        if (seat.status !== "HELD") {
            return false;
        }
        if (!currentUserId) {
            return false;
        }
        return Number(seat.heldByUserId) === currentUserId;
    }

    function getRemainingSeconds(seat) {
        if (!seat.ttl) {
            return 0;
        }
        const elapsed = Math.floor((now - fetchedAt) / 1000);
        const remaining = seat.ttl - elapsed;
        if (remaining < 0) {
            return 0;
        }
        return remaining;
    }

    const cartSeats = seats.filter((seat) => isHeldByMe(seat));

    let availableCount = 0;
    let heldCount = 0;
    let bookedCount = 0;
    for (let i = 0; i < seats.length; i++) {
        if (seats[i].status === "AVAILABLE") {
            availableCount += 1;
        } else if (seats[i].status === "HELD") {
            heldCount += 1;
        } else if (seats[i].status === "BOOKED") {
            bookedCount += 1;
        }
    }

    async function handleHoldSeat(seatCode) {
        setBusySeat(seatCode);
        setActionError("");
        setActionMessage("");
        try {
            const response = await api.post(`/events/${eventId}/seats/${seatCode}/hold`);
            setActionMessage(response.data.message || `Seat ${seatCode} added to cart`);
            await refreshSeats();
        } catch (err) {
            if (err.response && err.response.data && err.response.data.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError(err.message || "Could not hold seat");
            }
        } finally {
            setBusySeat("");
        }
    }

    async function handleReleaseSeat(seatCode) {
        setBusySeat(seatCode);
        setActionError("");
        setActionMessage("");
        try {
            const response = await api.delete(`/events/${eventId}/seats/${seatCode}/hold`);
            setActionMessage(response.data.message || `Seat ${seatCode} removed from cart`);
            await refreshSeats();
        } catch (err) {
            if (err.response && err.response.data && err.response.data.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError(err.message || "Could not release seat");
            }
        } finally {
            setBusySeat("");
        }
    }

    async function handleConfirmCart() {
        if (cartSeats.length === 0) {
            return;
        }

        setCartBusy(true);
        setActionError("");
        setActionMessage("");
        try {
            const seatCodes = cartSeats.map((seat) => seat.seat_code);
            const response = await api.post(`/events/${eventId}/seats/confirm-batch`, {
                seatCodes: seatCodes,
            });
            setActionMessage(response.data.message || "Seats booked!");
            await refreshSeats();
        } catch (err) {
            if (err.response && err.response.data && err.response.data.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError(err.message || "Could not confirm booking");
            }
            await refreshSeats();
        } finally {
            setCartBusy(false);
        }
    }

    async function handleClearCart() {
        if (cartSeats.length === 0) {
            return;
        }

        setCartBusy(true);
        setActionError("");
        setActionMessage("");
        try {
            const requests = cartSeats.map((seat) =>
                api.delete(`/events/${eventId}/seats/${seat.seat_code}/hold`)
            );
            await Promise.allSettled(requests);
            setActionMessage("Cart cleared");
            await refreshSeats();
        } catch (err) {
            setActionError(err.message || "Could not clear cart");
        } finally {
            setCartBusy(false);
        }
    }

    function handleSeatClick(seat) {
        if (!currentUserId) {
            setActionError("Please log in to hold and book seats.");
            return;
        }
        if (isHeldByMe(seat)) {
            handleReleaseSeat(seat.seat_code);
        } else if (seat.status === "AVAILABLE") {
            handleHoldSeat(seat.seat_code);
        }
    }

    const seatRows = groupSeatsByRow(seats);

    let seatsContent = null;
    if (loading) {
        seatsContent = (
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 p-6 space-y-6 animate-pulse">
                <div className="h-3 w-2/3 mx-auto rounded-full bg-slate-800" />
                <div className="space-y-3">
                    <div className="h-11 rounded-lg bg-slate-800/70" />
                    <div className="h-11 rounded-lg bg-slate-800/70" />
                    <div className="h-11 rounded-lg bg-slate-800/70" />
                    <div className="h-11 rounded-lg bg-slate-800/70" />
                </div>
            </div>
        );
    } else if (error) {
        seatsContent = (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-5 flex items-center gap-3 text-red-300">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p className="text-sm font-medium">Error: {error}</p>
            </div>
        );
    } else if (seats.length === 0) {
        seatsContent = (
            <div className="rounded-2xl bg-slate-900/50 border border-slate-800/80 p-10 text-center space-y-2">
                <p className="text-base font-semibold text-slate-200">No seats configured yet</p>
                <p className="text-sm text-slate-400">
                    The organizer has not generated the seating layout for this event yet.
                </p>
            </div>
        );
    } else {
        seatsContent = (
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 p-5 sm:p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-300">
                        <span className="flex items-center gap-1.5">
                            <span className="w-3.5 h-3.5 rounded-t-md rounded-b-xs bg-emerald-500/20 border border-emerald-500/70" />
                            Available ({availableCount})
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="w-3.5 h-3.5 rounded-t-md rounded-b-xs bg-sky-500/25 border border-sky-400" />
                            In Cart ({cartSeats.length})
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="w-3.5 h-3.5 rounded-t-md rounded-b-xs bg-amber-500/20 border border-amber-500/70" />
                            Held ({heldCount})
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="w-3.5 h-3.5 rounded-t-md rounded-b-xs bg-slate-800 border border-slate-700" />
                            Booked ({bookedCount})
                        </span>
                    </div>
                </div>

                {/* Stage / Screen indicator */}
                <div className="flex flex-col items-center space-y-2 pt-1">
                    <div className="w-full max-w-md h-2 rounded-t-full bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent shadow-[0_6px_24px_rgba(16,185,129,0.28)]" />
                    <span className="text-[10px] font-semibold tracking-[0.28em] uppercase text-slate-500">
                        Stage / Screen This Way
                    </span>
                </div>

                {/* Row-grouped seat grid */}
                <div className="overflow-x-auto pb-2">
                    <div className="inline-flex flex-col gap-2.5 min-w-full items-center">
                        {seatRows.map((group) => (
                            <div key={group.row} className="flex items-center gap-3">
                                <span className="w-6 text-right text-xs font-mono font-bold text-slate-500 select-none shrink-0">
                                    {group.row}
                                </span>

                                <div className="flex items-center gap-2">
                                    {group.seats.map((seat) => {
                                        const mine = isHeldByMe(seat);
                                        const isThisBusy = busySeat === seat.seat_code;

                                        let seatStyle =
                                            "bg-emerald-500/15 border-emerald-500/60 text-emerald-200 hover:bg-emerald-500/30 hover:border-emerald-400 hover:-translate-y-0.5 cursor-pointer";
                                        let tooltip = `${seat.seat_code} — Available`;

                                        if (seat.status === "BOOKED") {
                                            seatStyle =
                                                "bg-slate-800/80 border-slate-700/70 text-slate-600 cursor-not-allowed";
                                            tooltip = `${seat.seat_code} — Booked`;
                                        } else if (mine) {
                                            seatStyle =
                                                "bg-sky-500/25 border-sky-400 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.22)] hover:bg-sky-500/35 cursor-pointer";
                                            tooltip = `${seat.seat_code} — In Your Cart (click to release)`;
                                        } else if (seat.status === "HELD") {
                                            seatStyle =
                                                "bg-amber-500/15 border-amber-500/50 text-amber-300/80 opacity-80 cursor-not-allowed";
                                            tooltip = `${seat.seat_code} — Held by another user`;
                                        }

                                        const canInteract = seat.status === "AVAILABLE" || mine;
                                        const isDisabled =
                                            !canInteract ||
                                            eventStatus !== "ACTIVE" ||
                                            isThisBusy ||
                                            cartBusy;

                                        let seatBody = (
                                            <span className="text-xs font-bold tracking-tight">
                                                {seat.seat_code}
                                            </span>
                                        );
                                        if (isThisBusy) {
                                            seatBody = <Loader2 className="w-3.5 h-3.5 animate-spin" />;
                                        }

                                        return (
                                            <button
                                                key={seat.id}
                                                type="button"
                                                title={tooltip}
                                                disabled={isDisabled}
                                                onClick={() => {
                                                    handleSeatClick(seat);
                                                }}
                                                className={`w-11 h-11 rounded-t-xl rounded-b-md border flex items-center justify-center transition duration-150 ${seatStyle}`}
                                            >
                                                {seatBody}
                                            </button>
                                        );
                                    })}
                                </div>

                                <span className="w-6 text-left text-xs font-mono font-bold text-slate-500 select-none shrink-0">
                                    {group.row}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    let cartContent = null;
    if (!currentUserId) {
        cartContent = (
            <div className="space-y-4">
                <p className="text-sm text-slate-400">
                    Sign in to hold seats for 5 minutes and confirm your booking.
                </p>
                <Link
                    to="/login"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 transition"
                >
                    <LogIn className="w-4 h-4" />
                    Log In to Book
                </Link>
            </div>
        );
    } else if (cartSeats.length === 0) {
        cartContent = (
            <div className="py-6 text-center space-y-2">
                <div className="w-10 h-10 mx-auto rounded-xl bg-slate-800/80 flex items-center justify-center text-slate-500">
                    <Lock className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-slate-300">No seats selected</p>
                <p className="text-xs text-slate-500">
                    Click any green seat on the map to lock it in your cart for 5 minutes.
                </p>
            </div>
        );
    } else {
        let confirmButtonBody = (
            <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm {cartSeats.length} Seat(s)</span>
            </>
        );
        if (cartBusy) {
            confirmButtonBody = (
                <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Confirming...</span>
                </>
            );
        }

        cartContent = (
            <div className="space-y-4">
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {cartSeats.map((seat) => {
                        const remaining = getRemainingSeconds(seat);
                        let timerClass = "text-amber-300 bg-amber-500/10 border-amber-500/30";
                        if (remaining <= 60) {
                            timerClass = "text-red-300 bg-red-500/15 border-red-500/40 animate-pulse";
                        }

                        return (
                            <div
                                key={seat.id}
                                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/30 text-sm font-bold text-sky-300">
                                        {seat.seat_code}
                                    </span>
                                    <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-mono font-medium ${timerClass}`}
                                    >
                                        <Clock className="w-3 h-3" />
                                        {formatTime(remaining)}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        handleReleaseSeat(seat.seat_code);
                                    }}
                                    disabled={busySeat === seat.seat_code || cartBusy}
                                    aria-label={`Remove seat ${seat.seat_code}`}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        );
                    })}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                    <button
                        type="button"
                        onClick={handleConfirmCart}
                        disabled={cartBusy || eventStatus !== "ACTIVE"}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
                    >
                        {confirmButtonBody}
                    </button>

                    <button
                        type="button"
                        onClick={handleClearCart}
                        disabled={cartBusy}
                        className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-slate-800/80 text-slate-300 border border-slate-700/80 text-xs font-semibold hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50 transition cursor-pointer"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        Clear Cart
                    </button>
                </div>
            </div>
        );
    }

    let statusBadge = null;
    if (eventStatus) {
        let badgeStyle = "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
        if (eventStatus === "CANCELLED") {
            badgeStyle = "bg-red-500/10 text-red-300 border-red-500/30";
        }
        statusBadge = (
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle}`}>
                {eventStatus}
            </span>
        );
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

    let pageTitle = `Event #${eventId}`;
    if (passedEvent && passedEvent.title) {
        pageTitle = passedEvent.title;
    }

    let eventMeta = null;
    if (passedEvent) {
        eventMeta = (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-slate-400">
                <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-slate-500" />
                    {passedEvent.venue}
                </span>
                <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-slate-500" />
                    {new Date(passedEvent.event_date).toLocaleString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                    })}
                </span>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="space-y-3">
                <Link
                    to="/"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-emerald-400 transition"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Events
                </Link>

                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
                            {pageTitle}
                        </h1>
                        {statusBadge}
                    </div>
                    {eventMeta}
                </div>
            </div>

            {feedbackBox}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                <div className="lg:col-span-2">{seatsContent}</div>

                <aside className="lg:sticky lg:top-24 rounded-2xl bg-slate-900/70 border border-slate-800/80 p-5 space-y-4 shadow-sm">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                        <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                            <ShoppingBag className="w-4 h-4 text-emerald-400" />
                            Seat Cart
                        </h2>
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300">
                            {cartSeats.length}
                        </span>
                    </div>

                    {cartContent}
                </aside>
            </div>
        </div>
    );
}

export default EventSeatsPage;