"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import HospitalLogo from "@/components/HospitalLogo";

export default function HospitalHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header style={{ position: "sticky", top: 0, zIndex: 100, background: "rgba(255, 255, 255, 0.96)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--line)" }}>
      {/* Top Emergency & Accreditation Bar */}
      <div style={{ background: "linear-gradient(90deg, #0d1e38 0%, #17325c 100%)", color: "#f8fafc", padding: "6px 0", fontSize: "12.5px" }}>
        <div className="container" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#fecaca", fontWeight: 600 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444", display: "inline-block", animation: "pulse 1.5s infinite" }} />
              24x7 Emergency Triage: <strong>108</strong> / <strong>1800-11-2233</strong>
            </span>
            <span style={{ color: "#94a3b8" }}>|</span>
            <span style={{ color: "#cbd5e1" }}>
              🏥 <strong>AIIA New Delhi</strong> & Apex Medical Center Complex
            </span>
            <span style={{ color: "#94a3b8" }} className="hide-mobile">|</span>
            <span style={{ color: "#86efac", fontWeight: 500 }} className="hide-mobile">
              ✓ ABDM M1/M2 Certified • NABH Accredited
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ color: "#93c5fd", fontSize: "12px" }}>
              OPD Hours: Mon–Sat 8:00 AM – 4:00 PM
            </span>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <span style={{ fontSize: "11px", background: "rgba(255,255,255,0.12)", padding: "2px 8px", borderRadius: 4, color: "#ffffff" }}>EN</span>
              <span style={{ fontSize: "11px", background: "rgba(255,255,255,0.06)", padding: "2px 8px", borderRadius: 4, color: "#cbd5e1" }}>हिन्दी</span>
              <span style={{ fontSize: "11px", background: "rgba(255,255,255,0.06)", padding: "2px 8px", borderRadius: 4, color: "#cbd5e1" }}>தமிழ்</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Hospital Navigation Header */}
      <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "76px" }}>
        {/* Brand Logo & Institute Name */}
        <HospitalLogo size="md" showText={true} showBadge={true} showSubtitle={true} href="/" />

        {/* Desktop Nav Links */}
        <nav style={{ display: "flex", alignItems: "center", gap: 24 }} className="desktop-nav">
          <Link
            href="/"
            style={{
              fontSize: "14.5px",
              fontWeight: pathname === "/" ? 700 : 500,
              color: pathname === "/" ? "var(--teal)" : "var(--navy)",
              transition: "color 0.15s ease",
            }}
          >
            Hospital Home
          </Link>
          <Link
            href="/#departments"
            style={{ fontSize: "14.5px", fontWeight: 500, color: "var(--navy)", transition: "color 0.15s ease" }}
          >
            OPD Specialties
          </Link>
          <Link
            href="/#how-it-works"
            style={{ fontSize: "14.5px", fontWeight: 500, color: "var(--navy)", transition: "color 0.15s ease" }}
          >
            How Kiosk Works
          </Link>
          <Link
            href="/kiosk"
            style={{
              fontSize: "14.5px",
              fontWeight: pathname.startsWith("/kiosk") ? 700 : 600,
              color: pathname.startsWith("/kiosk") ? "var(--teal)" : "var(--teal-dark)",
              display: "flex",
              alignItems: "center",
              gap: 5
            }}
          >
            <span>🩺</span> Patient Intake
          </Link>
          <Link
            href="/dashboard"
            style={{
              fontSize: "14.5px",
              fontWeight: pathname.startsWith("/dashboard") ? 700 : 500,
              color: pathname.startsWith("/dashboard") ? "var(--blue)" : "var(--navy)",
              display: "flex",
              alignItems: "center",
              gap: 5
            }}
          >
            <span>👨‍⚕️</span> Doctor OPD Queue
          </Link>
        </nav>

        {/* Action CTAs */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Link href="/dashboard" className="btn btn-secondary btn-sm" style={{ fontWeight: 600 }}>
            Doctor Portal
          </Link>
          <Link href="/kiosk" className="btn btn-primary btn-sm" style={{ fontWeight: 600 }}>
            <span>Start Kiosk Intake</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>

          {/* Mobile Menu Button */}
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              display: "none",
              background: "none",
              border: "1px solid var(--line)",
              borderRadius: 8,
              padding: 8,
              cursor: "pointer",
            }}
            aria-label="Toggle menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2">
              {mobileMenuOpen ? (
                <path d="M18 6L6 18M6 6l12 12" />
              ) : (
                <path d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div style={{ background: "#ffffff", borderBottom: "1px solid var(--line)", padding: "16px 20px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Link href="/" onClick={() => setMobileMenuOpen(false)} style={{ padding: "8px 0", fontWeight: 600 }}>
              Hospital Home
            </Link>
            <Link href="/#departments" onClick={() => setMobileMenuOpen(false)} style={{ padding: "8px 0" }}>
              OPD Specialties & Departments
            </Link>
            <Link href="/#how-it-works" onClick={() => setMobileMenuOpen(false)} style={{ padding: "8px 0" }}>
              How Kiosk Intake Works
            </Link>
            <Link href="/kiosk" onClick={() => setMobileMenuOpen(false)} style={{ padding: "8px 0", color: "var(--teal)", fontWeight: 700 }}>
              🩺 Start Patient Kiosk Intake
            </Link>
            <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} style={{ padding: "8px 0", color: "var(--blue)", fontWeight: 700 }}>
              👨‍⚕️ Doctor OPD Queue Dashboard
            </Link>
          </div>
        </div>
      )}

      <style jsx>{`
        @media (max-width: 900px) {
          .desktop-nav {
            display: none !important;
          }
          .mobile-menu-btn {
            display: block !important;
          }
        }
        @media (max-width: 640px) {
          .hide-mobile {
            display: none !important;
          }
        }
      `}</style>
    </header>
  );
}
