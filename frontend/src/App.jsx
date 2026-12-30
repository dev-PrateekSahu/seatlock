import { useState } from "react";
import { Routes, Route, NavLink, Link, useNavigate } from "react-router";
import {
    Ticket,
    Calendar,
    LayoutDashboard,
    ShieldCheck,
    Sparkles,
    LogOut,
    LogIn,
    UserPlus,
    Menu,
    X,
    ArrowLeft,
} from "lucide-react";
import EventsPage from "./pages/EventPage";
import EventSeatsPage from "./pages/EventSeatsPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import OrganizerPage from "./pages/OrganizerPage";
import BecomeOrganizerPage from "./pages/BecomeOrganizerPage";
import AdminPage from "./pages/AdminPage";
import ProtectedRoute from "./components/ProtectedRoute";
import ServerWakeBanner from "./components/ServerWakeBanner";

function NotFoundPage() {
    return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
                <Ticket className="w-7 h-7" />
            </div>
            <div className="space-y-1">
                <h2 className="text-2xl font-bold text-slate-100">404 — Page Not Found</h2>
                <p className="text-sm text-slate-400">The page you are looking for does not exist.</p>
            </div>
            <Link
                to="/"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 transition"
            >
                <ArrowLeft className="w-4 h-4" />
                Back to Events
            </Link>
        </div>
    );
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

function getRoleBadgeClass(role) {
    if (role === "ADMIN") {
        return "bg-violet-500/15 text-violet-300 border-violet-500/30";
    }
    if (role === "ORGANIZER") {
        return "bg-sky-500/15 text-sky-300 border-sky-500/30";
    }
    return "bg-slate-800 text-slate-300 border-slate-700";
}

function getNavLinkClass({ isActive }) {
    const base = "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition";
    if (isActive) {
        return `${base} bg-emerald-500/15 text-emerald-300 border border-emerald-500/30`;
    }
    return `${base} text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent`;
}

function App() {
    const [token, setToken] = useState(localStorage.getItem("token"));
    const [user, setUser] = useState(getStoredUser());
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const navigate = useNavigate();

    function handleAuthChange() {
        setToken(localStorage.getItem("token"));
        setUser(getStoredUser());
        setMobileMenuOpen(false);
        navigate("/");
    }

    function handleLogout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setToken(null);
        setUser(null);
        setMobileMenuOpen(false);
        navigate("/login");
    }

    function closeMobileMenu() {
        setMobileMenuOpen(false);
    }

    let bookingsLink = null;
    let organizerLink = null;
    let becomeOrganizerLink = null;
    let adminLink = null;
    let authControls = null;

    if (token) {
        bookingsLink = (
            <NavLink to="/bookings" onClick={closeMobileMenu} className={getNavLinkClass}>
                <Ticket className="w-4 h-4" />
                My Bookings
            </NavLink>
        );

        if (user && (user.role === "ORGANIZER" || user.role === "ADMIN")) {
            organizerLink = (
                <NavLink to="/organizer" onClick={closeMobileMenu} className={getNavLinkClass}>
                    <LayoutDashboard className="w-4 h-4" />
                    Organizer
                </NavLink>
            );
        }

        if (user && user.role === "USER") {
            becomeOrganizerLink = (
                <NavLink to="/become-organizer" onClick={closeMobileMenu} className={getNavLinkClass}>
                    <Sparkles className="w-4 h-4" />
                    Become Organizer
                </NavLink>
            );
        }

        if (user && user.role === "ADMIN") {
            adminLink = (
                <NavLink to="/admin" onClick={closeMobileMenu} className={getNavLinkClass}>
                    <ShieldCheck className="w-4 h-4" />
                    Admin
                </NavLink>
            );
        }

        let userBadge = null;
        if (user) {
            const label = user.name || user.email;
            userBadge = (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
                    <span className="text-sm font-medium text-slate-200 max-w-[140px] truncate">
                        {label}
                    </span>
                    <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wider border ${getRoleBadgeClass(user.role)}`}
                    >
                        {user.role}
                    </span>
                </div>
            );
        }

        authControls = (
            <div className="flex flex-wrap items-center gap-3">
                {userBadge}
                <button
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition cursor-pointer"
                >
                    <LogOut className="w-4 h-4" />
                    Logout
                </button>
            </div>
        );
    } else {
        authControls = (
            <div className="flex items-center gap-2">
                <NavLink to="/login" onClick={closeMobileMenu} className={getNavLinkClass}>
                    <LogIn className="w-4 h-4" />
                    Login
                </NavLink>
                <Link
                    to="/register"
                    onClick={closeMobileMenu}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition"
                >
                    <UserPlus className="w-4 h-4" />
                    Register
                </Link>
            </div>
        );
    }

    let menuIcon = <Menu className="w-5 h-5" />;
    if (mobileMenuOpen) {
        menuIcon = <X className="w-5 h-5" />;
    }

    let mobileDrawer = null;
    if (mobileMenuOpen) {
        mobileDrawer = (
            <div className="md:hidden border-t border-slate-800/80 bg-slate-950 px-4 py-4 space-y-4">
                <div className="flex flex-col gap-1">
                    <NavLink to="/" end onClick={closeMobileMenu} className={getNavLinkClass}>
                        <Calendar className="w-4 h-4" />
                        Events
                    </NavLink>
                    {bookingsLink}
                    {organizerLink}
                    {becomeOrganizerLink}
                    {adminLink}
                </div>
                <div className="pt-3 border-t border-slate-800/80">{authControls}</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 text-slate-300 flex flex-col">
            <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
                <nav className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-6">
                        <Link
                            to="/"
                            onClick={closeMobileMenu}
                            className="flex items-center gap-2.5 text-slate-100 font-bold text-lg tracking-tight group"
                        >
                            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/25 transition">
                                <Ticket className="w-4 h-4" />
                            </span>
                            <span>
                                Seat<span className="text-emerald-400">Lock</span>
                            </span>
                        </Link>

                        <div className="hidden md:flex items-center gap-1">
                            <NavLink to="/" end className={getNavLinkClass}>
                                <Calendar className="w-4 h-4" />
                                Events
                            </NavLink>
                            {bookingsLink}
                            {organizerLink}
                            {becomeOrganizerLink}
                            {adminLink}
                        </div>
                    </div>

                    <div className="hidden md:flex items-center">{authControls}</div>

                    <button
                        type="button"
                        onClick={() => {
                            setMobileMenuOpen(!mobileMenuOpen);
                        }}
                        aria-label="Toggle navigation menu"
                        className="md:hidden p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
                    >
                        {menuIcon}
                    </button>
                </nav>

                {mobileDrawer}
            </header>

            <main className="flex-1 w-full mx-auto max-w-6xl px-4 sm:px-6 py-8">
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

            <ServerWakeBanner />
        </div>
    );
}

export default App;