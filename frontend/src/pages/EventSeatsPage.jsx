import api from "../api/client";
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router";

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

function EventSeatsPage() {
    const { eventId } = useParams();
    const currentUserId = getCurrentUserId();

    const [seats, setSeats] = useState([]);
    const [eventStatus, setEventStatus] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [actionError, setActionError] = useState("");
    const [busySeat, setBusySeat] = useState("");
    const [cartBusy, setCartBusy] = useState(false);

    const [fetchedAt, setFetchedAt] = useState(Date.now());
    const [now, setNow] = useState(Date.now());

    async function fetchSeats(showLoading = true) {
        if (showLoading) {
            setLoading(true);
        }
        setError("");
        try {
            const response = await api.get(`/events/${eventId}/seats`);
            const timestamp = Date.now();
            setSeats(response.data.seats);
            setEventStatus(response.data.eventStatus);
            setFetchedAt(timestamp);
            setNow(timestamp);
        } catch (err) {
            setError(err.message || "Could not load seats");
        } finally {
            if (showLoading) {
                setLoading(false);
            }
        }
    }

    useEffect(() => {
        fetchSeats();

        const pollTimer = setInterval(() => {
            fetchSeats(false);
        }, 5000);

        const tickTimer = setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => {
            clearInterval(pollTimer);
            clearInterval(tickTimer);
        };
    }, [eventId]);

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

    async function handleHoldSeat(seatCode) {
        setBusySeat(seatCode);
        setActionError("");
        setActionMessage("");
        try {
            const response = await api.post(`/events/${eventId}/seats/${seatCode}/hold`);
            setActionMessage(response.data.message || `Seat ${seatCode} added to cart`);
            await fetchSeats(false);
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
            await fetchSeats(false);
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
            await fetchSeats(false);
        } catch (err) {
            if (err.response && err.response.data && err.response.data.error) {
                setActionError(err.response.data.error);
            } else {
                setActionError(err.message || "Could not confirm booking");
            }
            await fetchSeats(false);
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
            await fetchSeats(false);
        } catch (err) {
            setActionError(err.message || "Could not clear cart");
        } finally {
            setCartBusy(false);
        }
    }

    function handleSeatClick(seat) {
        if (isHeldByMe(seat)) {
            handleReleaseSeat(seat.seat_code);
        } else if (seat.status === "AVAILABLE") {
            handleHoldSeat(seat.seat_code);
        }
    }

    let seatsContent;
    if (loading) {
        seatsContent = <p className="text-slate-400">Loading seats...</p>;
    } else if (error) {
        seatsContent = <p className="text-red-400">Error: {error}</p>;
    } else if (seats.length === 0) {
        seatsContent = <p className="text-slate-400">No seats created for this event yet.</p>;
    } else {
        seatsContent = (
            <div className="space-y-4">
                <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-emerald-500/40 border border-emerald-500" />
                        Available
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-sky-500/40 border border-sky-400" />
                        In Your Cart
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-amber-500/40 border border-amber-500" />
                        Held by Others
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-slate-800 border border-slate-700" />
                        Booked
                    </span>
                </div>

                <div className="grid grid-cols-5 gap-3 max-w-lg">
                    {seats.map((seat) => {
                        const mine = isHeldByMe(seat);

                        let seatStyle = "bg-emerald-500/20 border-emerald-500 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer";
                        let seatLabel = seat.status;

                        if (seat.status === "BOOKED") {
                            seatStyle = "bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed";
                        } else if (mine) {
                            seatStyle = "bg-sky-500/20 border-sky-400 text-sky-300 hover:bg-sky-500/30 cursor-pointer";
                            seatLabel = "IN CART";
                        } else if (seat.status === "HELD") {
                            seatStyle = "bg-amber-500/20 border-amber-500 text-amber-300 opacity-75 cursor-not-allowed";
                        }

                        const canInteract = seat.status === "AVAILABLE" || mine;
                        const isDisabled = !canInteract || eventStatus !== "ACTIVE" || busySeat === seat.seat_code || cartBusy;

                        return (
                            <button
                                key={seat.id}
                                disabled={isDisabled}
                                onClick={() => {
                                    handleSeatClick(seat);
                                }}
                                className={`border rounded-lg p-3 text-center transition ${seatStyle}`}
                            >
                                <p className="font-bold">{seat.seat_code}</p>
                                <p className="text-xs">{seatLabel}</p>
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    }

    let cartContent = null;
    if (cartSeats.length === 0) {
        cartContent = (
            <p className="text-sm text-slate-400">
                Click any available seat to hold it for 5 minutes.
            </p>
        );
    } else {
        let confirmLabel = `Confirm ${cartSeats.length} Seat(s)`;
        if (cartBusy) {
            confirmLabel = "Processing...";
        }

        cartContent = (
            <div className="space-y-4">
                <div className="space-y-2">
                    {cartSeats.map((seat) => {
                        const remaining = getRemainingSeconds(seat);
                        return (
                            <div
                                key={seat.id}
                                className="flex items-center justify-between px-3 py-2 rounded bg-slate-950 border border-slate-800"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="font-bold text-sky-300">{seat.seat_code}</span>
                                    <span className="text-xs font-mono text-amber-300">
                                        {formatTime(remaining)}
                                    </span>
                                </div>

                                <button
                                    onClick={() => {
                                        handleReleaseSeat(seat.seat_code);
                                    }}
                                    disabled={busySeat === seat.seat_code || cartBusy}
                                    className="text-xs text-red-400 hover:text-red-300 disabled:opacity-50 cursor-pointer"
                                >
                                    Remove
                                </button>
                            </div>
                        );
                    })}
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-800">
                    <button
                        onClick={handleConfirmCart}
                        disabled={cartBusy || eventStatus !== "ACTIVE"}
                        className="w-full py-2 rounded bg-emerald-500 text-slate-950 font-medium hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                    >
                        {confirmLabel}
                    </button>

                    <button
                        onClick={handleClearCart}
                        disabled={cartBusy}
                        className="w-full py-2 rounded bg-slate-800 text-slate-200 border border-slate-700 text-sm hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                    >
                        Clear Cart
                    </button>
                </div>
            </div>
        );
    }

    let statusBadge = null;
    if (eventStatus) {
        statusBadge = (
            <span className="text-xs font-mono text-slate-400">
                ({eventStatus})
            </span>
        );
    }

    let feedbackBox = null;
    if (actionError) {
        feedbackBox = <p className="text-sm text-red-400">{actionError}</p>;
    } else if (actionMessage) {
        feedbackBox = <p className="text-sm text-emerald-400">{actionMessage}</p>;
    }

    return (
        <div className="space-y-4">
            <Link to="/" className="text-sm text-emerald-400 hover:underline">
                Back to Events
            </Link>

            <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-100">
                    Event #{eventId} Seats
                </h1>
                {statusBadge}
            </div>

            {feedbackBox}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                <div className="lg:col-span-2">{seatsContent}</div>

                <div className="p-5 rounded-lg bg-slate-900/60 border border-slate-800 space-y-4">
                    <h2 className="text-lg font-semibold text-slate-100">
                        Seat Cart ({cartSeats.length})
                    </h2>
                    {cartContent}
                </div>
            </div>
        </div>
    );
}

export default EventSeatsPage;