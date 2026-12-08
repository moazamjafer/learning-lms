"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";

export function Navbar() {
  const { user, teacherStatus, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand">
          <span className="badge badge-primary" style={{ boxShadow: "0 0 14px rgba(99, 102, 241, 0.45)" }}>
            LMS
          </span>
          <span className="gradient-title">Learning Academy</span>
        </Link>

        <nav className="nav-links">
          <Link href="/" className="nav-link">
            Catalog
          </Link>

          {user && (
            <Link href="/student" className="nav-link">
              My Learning
            </Link>
          )}

          {user?.roles.includes("teacher") && (
            <Link href="/teacher" className="nav-link">
              Teacher Studio
              {teacherStatus === "pending" && (
                <span className="badge badge-warn" style={{ marginLeft: 6 }}>
                  Pending
                </span>
              )}
              {teacherStatus === "banned" && (
                <span className="badge badge-danger" style={{ marginLeft: 6 }}>
                  Banned
                </span>
              )}
            </Link>
          )}

          {user?.roles.includes("admin") && (
            <Link href="/admin" className="nav-link">
              Admin
            </Link>
          )}

          {!user ? (
            <div className="row">
              <Link href="/login" className="btn btn-secondary btn-sm">
                Log in
              </Link>
              <Link href="/register" className="btn btn-sm">
                Sign up
              </Link>
            </div>
          ) : (
            <div className="row">
              <span className="muted">{user.name}</span>
              <button onClick={handleLogout} className="btn btn-secondary btn-sm">
                Logout
              </button>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
