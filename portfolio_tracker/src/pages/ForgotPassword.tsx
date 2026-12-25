import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import AuthLayout from "../components/AuthLayout";
import TextField from "../components/TextField";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      setError(error.message);
      return;
    }

    setSubmitted(true);
  };

  if (submitted) {
    return (
      <AuthLayout title="Check your email" subtitle={<>We sent a link to <strong>{email}</strong>. Click it to choose a new password.</>}>
        <Link to="/login" className="btn w-full">Back to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we'll send you a link to choose a new one.">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} />
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="btn-primary w-full">Send me a link</button>
      </form>
      <p className="mt-6 text-center"><Link to="/login" className="text-blue-800 underline">Back to sign in</Link></p>
    </AuthLayout>
  );
}
