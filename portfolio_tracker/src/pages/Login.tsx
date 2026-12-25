import { useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import AuthLayout from "../components/AuthLayout";
import TextField from "../components/TextField";

export default function Login() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error } = await login(email.trim(), password);
    setBusy(false);
    if (error) setError(error.message);
  };

  if (user) return <Navigate to="/watchlist" replace />;

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to see your watchlist.">
      <form className="space-y-4" onSubmit={handleLogin}>
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} />
        <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <div className="mt-6 flex flex-col items-center gap-3">
        <Link to="/forgot-password" className="text-blue-800 underline">Forgot your password?</Link>
        <Link to="/register" className="text-blue-800 underline">Create an account</Link>
      </div>
    </AuthLayout>
  );
}
