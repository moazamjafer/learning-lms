"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Navbar() {
  const { user, teacherStatus, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const links: Array<{ href: string; label: string; suffix?: React.ReactNode }> = [
    { href: "/", label: "Catalog" },
  ];

  if (user) links.push({ href: "/student", label: "My Learning" });
  if (user) links.push({ href: "/chat", label: "Lern" });

  if (user?.roles.includes("teacher")) {
    links.push({
      href: "/teacher",
      label: "Studio",
      suffix: teacherStatus === "pending" ? <span className="badge badge-warn">Pending</span> : null,
    });
  }
  if (user?.roles.includes("admin")) links.push({ href: "/admin", label: "Admin" });

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand" aria-label="Lern home">
          <span className="brand-mark">L</span>
          <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
            Lern
            <span className="brand-sub">Atelier</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Primary">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`nav-link ${isActive(link.href) ? "is-active" : ""}`}
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.label}
              {link.suffix}
            </Link>
          ))}
        </nav>

        <div className="nav-right">
          {user ? (
            <>
              <span className="avatar-chip">
                <span className="avatar">{initials(user.name)}</span>
                <span className="lern-ellipsis" style={{ maxWidth: 120 }}>
                  {user.name}
                </span>
              </span>
              <button onClick={handleLogout} className="btn btn-ghost btn-sm">
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">
                Log in
              </Link>
              <Link href="/register" className="btn btn-sm">
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
