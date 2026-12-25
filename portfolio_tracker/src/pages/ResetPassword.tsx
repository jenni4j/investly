import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import AuthLayout from "../components/AuthLayout";
import TextField from "../components/TextField";

export default function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Supabase fires PASSWORD_RECOVERY when it detects the reset token in the URL hash
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError(error.message);
      return;
    }

    setDone(true);
    setTimeout(() => navigate("/watchlist"), 2000);
  };

  if (done) {
    return <AuthLayout title="Password updated" subtitle="Taking you to your watchlist…">{null}</AuthLayout>;
  }

  if (!ready) {
    return (
      <AuthLayout title="Checking your link…" subtitle="If nothing happens, the link may have expired.">
        <Link to="/forgot-password" className="btn w-full">Send me a new link</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <TextField label="New password" type="password" autoComplete="new-password" value={password} onChange={setPassword} />
        <TextField label="Type it again" type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} />
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="btn-primary w-full">Save new password</button>
      </form>
    </AuthLayout>
  );
}
