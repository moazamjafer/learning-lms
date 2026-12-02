"use client";

import { useCallback, useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { apiFetch } from "@/lib/api";
import { formatMoney, type AuthUser, type LedgerEntryItem } from "@/lib/types";

interface AdminStats {
  totalUsers: number;
  totalStudents: number;
  teachers: { pending: number; approved: number; banned: number };
}

export default function AdminConsolePage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [teachers, setTeachers] = useState<AuthUser[]>([]);
  const [ledger, setLedger] = useState<LedgerEntryItem[]>([]);
  const [error, setError] = useState("");

  const loadAdmin = useCallback(async () => {
    try {
      const [sRes, tRes, lRes] = await Promise.all([
        apiFetch<{ stats: AdminStats }>("/admin/stats"),
        apiFetch<{ teachers: AuthUser[] }>("/admin/teachers"),
        apiFetch<{ entries: LedgerEntryItem[] }>("/payments/admin/ledger"),
      ]);
      setStats(sRes.stats);
      setTeachers(tRes.teachers);
      setLedger(lRes.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin console");
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  const setTeacherStatus = async (teacherId: string, status: "approved" | "banned") => {
    setError("");
    try {
      await apiFetch(`/admin/teachers/${teacherId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    }
  };

  const markPaid = async (entryId: string) => {
    setError("");
    try {
      await apiFetch(`/payments/admin/ledger/${entryId}/mark-paid`, { method: "PATCH" });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  return (
    <RoleGuard role="admin">
      <main className="container">
        <h1>Admin Console</h1>
        <p className="muted mt-1">Approve or ban Teachers and settle platform payout ledger entries.</p>

        {error && <div className="alert alert-error mt-2">{error}</div>}

        {stats && (
          <section className="grid grid-4 mt-3">
            <div className="card">
              <span className="muted">Total Users</span>
              <div className="stat-num mt-1">{stats.totalUsers}</div>
            </div>
            <div className="card">
              <span className="muted">Pending Teachers</span>
              <div className="stat-num mt-1">{stats.teachers.pending}</div>
            </div>
            <div className="card">
              <span className="muted">Approved Teachers</span>
              <div className="stat-num mt-1">{stats.teachers.approved}</div>
            </div>
            <div className="card">
              <span className="muted">Banned Teachers</span>
              <div className="stat-num mt-1">{stats.teachers.banned}</div>
            </div>
          </section>
        )}

        <section className="card mt-3">
          <h2>Teacher Applications &amp; Moderation</h2>
          <div className="table-wrap mt-2">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((t) => {
                  const id = t._id || t.id;
                  const status = t.teacherProfile?.status ?? "none";
                  return (
                    <tr key={id}>
                      <td>{t.name}</td>
                      <td className="muted">{t.email}</td>
                      <td>
                        <span className={`badge ${status === "approved" ? "badge-success" : status === "banned" ? "badge-danger" : "badge-warn"}`}>
                          {status}
                        </span>
                      </td>
                      <td className="row">
                        {status !== "approved" && (
                          <button onClick={() => setTeacherStatus(id, "approved")} className="btn btn-accent btn-sm">
                            Approve
                          </button>
                        )}
                        {status !== "banned" && (
                          <button onClick={() => setTeacherStatus(id, "banned")} className="btn btn-danger btn-sm">
                            Ban
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card mt-3">
          <h2>Stripe Earnings &amp; Payout Ledger</h2>
          <div className="table-wrap mt-2">
            <table>
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Course</th>
                  <th>Type</th>
                  <th>Teacher Share</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((entry) => (
                  <tr key={entry._id}>
                    <td>{entry.teacherId?.name ?? "—"}</td>
                    <td>{entry.courseId?.title ?? "—"}</td>
                    <td>{entry.type}</td>
                    <td>{formatMoney(entry.teacherShareCents)}</td>
                    <td>
                      <span className={`badge ${entry.payoutStatus === "paid" ? "badge-success" : "badge-warn"}`}>
                        {entry.payoutStatus}
                      </span>
                    </td>
                    <td>
                      {entry.payoutStatus === "pending" && (
                        <button onClick={() => markPaid(entry._id)} className="btn btn-secondary btn-sm">
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </RoleGuard>
  );
}
