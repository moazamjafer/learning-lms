"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/auth-context";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [bio, setBio] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register({ name, email, password, role, bio: role === "teacher" ? bio : undefined });
      router.push(role === "teacher" ? "/teacher" : "/student");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container" style={{ maxWidth: 480 }}>
      <div className="card">
        <h1>Create your account</h1>
        <p className="muted mt-1">Join as a Student or apply as a Teacher (Uploader).</p>

        {error && <div className="alert alert-error mt-2">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-2">
          <div className="field">
            <label className="label">Account Type</label>
            <div className="row">
              <button
                type="button"
                onClick={() => setRole("student")}
                className={`btn btn-sm ${role === "student" ? "" : "btn-secondary"}`}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => setRole("teacher")}
                className={`btn btn-sm ${role === "teacher" ? "" : "btn-secondary"}`}
              >
                Teacher (Admin Approval)
              </button>
            </div>
          </div>

          <div className="field">
            <label className="label">Full Name</label>
            <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="field">
            <label className="label">Email</label>
            <input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          <div className="field">
            <label className="label">Password</label>
            <input type="password" className="input" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          {role === "teacher" && (
            <div className="field">
              <label className="label">Teaching Bio (shown to Admin for approval)</label>
              <textarea className="textarea" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Subjects you teach & experience..." />
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn" style={{ width: "100%" }}>
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="muted mt-2" style={{ textAlign: "center" }}>
          Already registered? <Link href="/login" style={{ color: "#a5b4fc" }}>Log in</Link>
        </p>
      </div>
    </main>
  );
}
