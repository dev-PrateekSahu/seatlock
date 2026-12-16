import api from "../api/client";
import { useState } from "react";
import { Link } from "react-router";
import {
    UserPlus,
    User,
    Mail,
    Lock,
    Eye,
    EyeOff,
    Loader2,
    AlertCircle,
    CheckCircle2,
    ArrowRight,
} from "lucide-react";

function RegisterPage() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [name, setName] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function handleSubmit(e) {
        e.preventDefault();
        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await api.post("/auth/register", {
                name: name,
                email: email,
                password: password,
            });

            setMessage(`Account created for ${response.data.user.name}! You can now sign in.`);
            setEmail("");
            setPassword("");
            setName("");
        } catch (err) {
            if (err.response && err.response.data && err.response.data.error) {
                setError(err.response.data.error);
            } else {
                setError(err.message || "Registration failed");
            }
        } finally {
            setLoading(false);
        }
    }

    let passwordInputType = "password";
    let passwordToggleIcon = <Eye className="w-4 h-4" />;
    if (showPassword) {
        passwordInputType = "text";
        passwordToggleIcon = <EyeOff className="w-4 h-4" />;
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
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-3 space-y-2 text-sm text-emerald-300">
                <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{message}</span>
                </div>
                <Link
                    to="/login"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-200 hover:underline"
                >
                    Go to Login
                    <ArrowRight className="w-3.5 h-3.5" />
                </Link>
            </div>
        );
    }

    let buttonContent = (
        <>
            <UserPlus className="w-4 h-4" />
            <span>Create Account</span>
        </>
    );
    if (loading) {
        buttonContent = (
            <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating account...</span>
            </>
        );
    }

    return (
        <div className="min-h-[70vh] flex items-center justify-center py-6">
            <div className="w-full max-w-md rounded-2xl bg-slate-900/70 border border-slate-800/80 p-6 sm:p-8 shadow-xl space-y-6">
                <div className="text-center space-y-2">
                    <div className="w-12 h-12 mx-auto rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                        <UserPlus className="w-6 h-6" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-100">
                        Create your account
                    </h1>
                    <p className="text-sm text-slate-400">
                        Join SeatLock to reserve seats for live events.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-300">
                            Full Name
                        </label>
                        <div className="relative">
                            <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value);
                                }}
                                placeholder="Prateek Sahu"
                                required
                                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-300">
                            Email
                        </label>
                        <div className="relative">
                            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => {
                                    setEmail(e.target.value);
                                }}
                                placeholder="you@example.com"
                                required
                                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-300">
                            Password
                        </label>
                        <div className="relative">
                            <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type={passwordInputType}
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                }}
                                placeholder="Choose a strong password"
                                required
                                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50 transition"
                            />
                            <button
                                type="button"
                                onClick={() => {
                                    setShowPassword(!showPassword);
                                }}
                                aria-label="Toggle password visibility"
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                            >
                                {passwordToggleIcon}
                            </button>
                        </div>
                    </div>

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

                <p className="text-center text-sm text-slate-400 pt-2 border-t border-slate-800/80">
                    Already have an account?{" "}
                    <Link to="/login" className="text-emerald-400 font-medium hover:text-emerald-300">
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}

export default RegisterPage;