import { useState } from "react";
import { Routes, Route, Link, useNavigate } from "react-router";
import EventsPage from "./pages/EventPage";
import EventSeatsPage from "./pages/EventSeatsPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import OrganizerPage from "./pages/OrganizerPage";
import BecomeOrganizerPage from "./pages/BecomeOrganizerPage";
import AdminPage from "./pages/AdminPage";
import ProtectedRoute from "./components/ProtectedRoute";

function NotFoundPage() {
    return <h2 className="text-xl font-semibold text-red-400">404 — Page Not Found</h2>;
}

function getStoredUser() {
    const raw = localStorage.getItem("user");
    if (!raw) {
        return null;
    }
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function App() {
    const [token, setToken] = useState(localStorage.getItem("token"));
    const [user, setUser] = useState(getStoredUser());
    const navigate = useNavigate();

    function handleAuthChange() {
        setToken(localStorage.getItem("token"));
        setUser(getStoredUser());
        navigate("/");
    }

    function handleLogout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setToken(null);
        setUser(null);
        navigate("/login");
    }

    let bookingsLink = null;
    let organizerLink = null;
    let becomeOrganizerLink = null;
    let adminLink = null;
    let authControls = null;

    if (token) {
        bookingsLink = <Link to="/bookings" className="hover:text-emerald-400">My Bookings</Link>;

        if (user && (user.role === "ORGANIZER" || user.role === "ADMIN")) {
            organizerLink = <Link to="/organizer" className="hover:text-emerald-400">Organizer</Link>;
        }

        if (user && user.role === "USER") {
            becomeOrganizerLink = <Link to="/become-organizer" className="hover:text-emerald-400">Become Organizer</Link>;
        }

        if (user && user.role === "ADMIN") {
            adminLink = <Link to="/admin" className="hover:text-emerald-400">Admin</Link>;
        }

        let userBadge = null;
        if (user) {
            const label = user.name || user.email;
            userBadge = <span className="text-slate-300">{label} ({user.role})</span>;
        }

        authControls = (
            <div className="flex items-center gap-4">
                {userBadge}
                <button onClick={handleLogout} className="text-red-400 hover:text-red-300 cursor-pointer">
                    Logout
                </button>
            </div>
        );
    } else {
        authControls = (
            <div className="flex items-center gap-6">
                <Link to="/login" className="hover:text-emerald-400">Login</Link>
                <Link to="/register" className="hover:text-emerald-400">Register</Link>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 text-slate-400">
            <nav className="border-b border-slate-800 bg-slate-900 px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div className="flex flex-wrap items-center gap-6">
                    <Link to="/" className="hover:text-emerald-400">Events</Link>
                    {bookingsLink}
                    {organizerLink}
                    {becomeOrganizerLink}
                    {adminLink}
                </div>

                {authControls}
            </nav>

            <main className="p-6">
                <Routes>
                    <Route path="/" element={<EventsPage />} />
                    <Route path="/events/:eventId" element={<EventSeatsPage />} />
                    <Route
                        path="/bookings"
                        element={
                            <ProtectedRoute token={token} user={user}>
                                <MyBookingsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/become-organizer"
                        element={
                            <ProtectedRoute token={token} user={user} allowedRoles={["USER"]}>
                                <BecomeOrganizerPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/organizer"
                        element={
                            <ProtectedRoute token={token} user={user} allowedRoles={["ORGANIZER", "ADMIN"]}>
                                <OrganizerPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/admin"
                        element={
                            <ProtectedRoute token={token} user={user} allowedRoles={["ADMIN"]}>
                                <AdminPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route path="/login" element={<LoginPage onLogin={handleAuthChange} />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                </Routes>
            </main>
        </div>
    );
}

export default App;