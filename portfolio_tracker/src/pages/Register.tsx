import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/useAuth";
import AuthLayout from "../components/AuthLayout";
import TextField from "../components/TextField";

export default function Register() {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(error.message);
    // No session means Supabase wants the address confirmed first.
    else if (!data.session) setCheckEmail(true);
  };

  if (user) return <Navigate to="/watchlist" replace />;

  if (checkEmail) {
    return (
      <AuthLayout title="Check your email" subtitle={<>We sent a message to <strong>{email}</strong>. Click the link in it, then sign in.</>}>
        <Link to="/login" className="btn-primary w-full">Go to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create an account" subtitle="Use the email address you check most often.">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} />
        <TextField label="Password" type="password" autoComplete="new-password" value={password} onChange={setPassword} />
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <p className="mt-6 text-center"><Link to="/login" className="text-blue-800 underline">I already have an account</Link></p>
    </AuthLayout>
  );
}
