"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/context/auth-context";
import type { UserRole } from "@/lib/types";

export function RoleGuard({
  role,
  children,
}: {
  role?: UserRole;
  children: ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="container">
        <div className="card">Loading your workspace...</div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="container">
        <div className="card">
          <h2>Sign in required</h2>
          <p className="muted mt-1">Please log in to access this page.</p>
          <div className="row mt-2">
            <Link href="/login" className="btn">
              Go to Login
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (role && !user.roles.includes(role)) {
    return (
      <main className="container">
        <div className="card">
          <h2>Access Restricted</h2>
          <p className="muted mt-1">
            Your account does not have the <strong>{role}</strong> role required here.
          </p>
          <div className="row mt-2">
            <Link href="/" className="btn btn-secondary">
              Back to Catalog
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
