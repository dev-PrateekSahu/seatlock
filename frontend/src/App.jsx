import { Routes, Route, Link } from "react-router";
import EventsPage from "./pages/EventsPage";
import EventSeatsPage from "./pages/EventSeatsPage";

function BookingsPage() {
    return <h2 className="text-xl font-semibold">My Bookings Page</h2>;
}

function OrganizerPage() {
    return <h2 className="text-xl font-semibold">Organizer / Admin Portal</h2>;
}

function LoginPage() {
    return <h2 className="text-xl font-semibold">Login Page</h2>;
}

function RegisterPage() {
    return <h2 className="text-xl font-semibold">Register Page</h2>;
}

function NotFoundPage() {
    return <h2 className="text-xl font-semibold text-red-400">404 — Page Not Found</h2>;
}

function App(){
    return (
        <div className="min-h-screen bg-slate-950 text-slate-400">
            <nav className="border-b border-slate-800 bg-slate-900 px-6 py-4 flex flex-wrap gap-6 text-sm">
                <Link to="/" className="hover:text-emerald-400">Events</Link>
                <Link to="/events/1" className="hover:text-emerald-400">Sample Seat Map</Link>
                <Link to="/bookings" className="hover:text-emerald-400">My Bookings</Link>
                <Link to="/organizer" className="hover:text-emerald-400">Organizer</Link>
                <Link to="/login" className="hover:text-emerald-400">Login</Link>
                <Link to="/register" className="hover:text-emerald-400">Register</Link>
            </nav>

            <main className="p-6">
                <Routes>
                    <Route path="/" element={<EventsPage />} />
                    <Route path="/events/:eventId" element={<EventSeatsPage />} />
                    <Route path="/bookings" element={<BookingsPage />} />
                    <Route path="/organizer" element={<OrganizerPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                </Routes>
            </main>
        </div>
    )
}


export default App;