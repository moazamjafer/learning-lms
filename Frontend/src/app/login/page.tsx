"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/auth-context";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.roles.includes("admin")) router.push("/admin");
      else if (user.roles.includes("teacher")) router.push("/teacher");
      else router.push("/student");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container" style={{ maxWidth: 460 }}>
      <div className="card">
        <h1>Welcome back</h1>
        <p className="muted mt-1">Sign in to continue learning or teaching.</p>

        {error && <div className="alert alert-error mt-2">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-2">
          <div className="field">
            <label className="label">Email</label>
            <input
              type="email"
              required
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="field">
            <label className="label">Password</label>
            <input
              type="password"
              required
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn" style={{ width: "100%" }}>
            {submitting ? "Signing in..." : "Log in"}
          </button>
        </form>

        <p className="muted mt-2" style={{ textAlign: "center" }}>
          New here? <Link href="/register" style={{ color: "#a5b4fc" }}>Create an account</Link>
        </p>
      </div>
    </main>
  );
}
