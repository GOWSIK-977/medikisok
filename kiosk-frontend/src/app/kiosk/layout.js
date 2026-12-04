"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ProgressRail from "@/components/ProgressRail";
import HospitalLogo from "@/components/HospitalLogo";

const STEP_BY_PATH = {
  "/kiosk": 0,
  "/kiosk/identify": 1,
  "/kiosk/consent": 2,
  "/kiosk/interview": 3,
  "/kiosk/documents": 4,
  "/kiosk/review": 5,
};

export default function KioskLayout({ children }) {
  const pathname = usePathname();
  const step = STEP_BY_PATH[pathname] ?? 0;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--paper)" }}>
      {/* Top Hospital Mini-Header */}
      <div style={{ background: "var(--navy)", color: "#ffffff", padding: "10px 20px", borderBottom: "1px solid #1e293b" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <HospitalLogo size="sm" lightTheme={true} showSubtitle={false} showBadge={true} href="/" />

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#93c5fd" }}>
              Terminal #04 · OPD Kiosk
            </span>
            <span style={{ fontSize: "11px", background: "rgba(16, 185, 129, 0.2)", border: "1px solid rgba(16, 185, 129, 0.4)", padding: "2px 8px", borderRadius: 4, color: "#86efac", fontWeight: 600 }}>
              ● Systems Live
            </span>
          </div>

          <div style={{ fontSize: "12px", color: "#fca5a5", fontWeight: 600 }}>
            🚨 Emergency Hotline: 108
          </div>
        </div>
      </div>

      {/* Progress Rail */}
      <ProgressRail step={step} />

      {/* Main Kiosk Content Area */}
      <div style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "flex-start", padding: "32px 16px 48px" }}>
        <div
          className="card"
          style={{
            width: "100%",
            maxWidth: 780,
            boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
            border: "1.5px solid var(--line)",
            borderRadius: "var(--radius-lg)",
            padding: "32px",
            background: "#ffffff",
          }}
        >
          {children}
        </div>
      </div>

      {/* Bottom Assistance Ribbon */}
      <div style={{ background: "#ffffff", borderTop: "1px solid var(--line)", padding: "12px 20px", textAlign: "center", fontSize: "12.5px", color: "var(--slate)" }}>
        Need help with this kiosk? Audio guidance is active. Ask any AIIA hospital volunteer or approach OPD Counter 1.
      </div>
    </div>
  );
}
