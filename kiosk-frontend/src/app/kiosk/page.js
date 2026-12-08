"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clearActiveSession, saveActiveSession } from "@/lib/registry";

const LANGUAGES = [
  { code: "en", label: "English", sub: "Standard English" },
  { code: "hi", label: "हिन्दी", sub: "Hindi voice & text" },
  { code: "ta", label: "தமிழ்", sub: "Tamil voice & text" },
  { code: "te", label: "తెలుగు", sub: "Telugu voice & text" },
  { code: "ml", label: "മലയാളം", sub: "Malayalam voice & text" },
  { code: "kn", label: "ಕನ್ನಡ", sub: "Kannada voice & text" },
  { code: "bn", label: "বাংলা", sub: "Bengali voice & text" },
  { code: "mr", label: "मराठी", sub: "Marathi voice & text" },
];

const DEPARTMENTS = [
  {
    code: "GENERAL_MEDICINE",
    label: "🏥 General Medicine OPD",
    desc: "Standard OPD clinical intake, acute complaints, fever, respiratory & systemic history",
    badge: "Modern Clinical",
    color: "var(--teal)",
    bg: "var(--teal-tint)",
  },
  {
    code: "AYUSH",
    label: "🌿 AYUSH & Ayurveda OPD",
    desc: "Comprehensive Ayurvedic intake & Dashavidha Pariksha (10-fold clinical examination)",
    badge: "AIIA Specialty",
    color: "var(--ayush)",
    bg: "var(--ayush-tint)",
  },
];

export default function KioskWelcome() {
  const router = useRouter();
  const [language, setLanguage] = useState("en");
  const [department, setDepartment] = useState("GENERAL_MEDICINE");

  function begin() {
    clearActiveSession();
    saveActiveSession({ language, department });
    router.push("/kiosk/identify");
  }

  return (
    <div>
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <span className="tag" style={{ marginBottom: 8 }}>AIIA Outpatient Intake</span>
        <h1 style={{ fontSize: 32, marginTop: 6, marginBottom: 8, color: "var(--navy)" }}>
          Patient Self-Check-in
        </h1>
        <p style={{ color: "var(--slate)", fontSize: 15.5, margin: 0 }}>
          Select your OPD department and preferred language to begin voice or touch intake.
        </p>
      </div>

      {/* DEPARTMENT SELECTION */}
      <div className="card" style={{ textAlign: "left", marginBottom: 22, background: "var(--surface)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div className="eyebrow" style={{ color: "var(--navy)" }}>1. Select OPD Department</div>
          <span style={{ fontSize: "12px", color: "var(--slate-soft)" }}>Select one</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {DEPARTMENTS.map((d) => {
            const isSelected = department === d.code;
            return (
              <button
                key={d.code}
                type="button"
                onClick={() => setDepartment(d.code)}
                style={{
                  textAlign: "left",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "16px 20px",
                  borderRadius: "12px",
                  border: isSelected ? `2px solid ${d.color}` : "1.5px solid var(--line)",
                  background: isSelected ? d.bg : "var(--surface)",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  boxShadow: isSelected ? "0 4px 12px rgba(0,0,0,0.04)" : "none",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 16, color: "var(--navy)" }}>{d.label}</span>
                    <span style={{ fontSize: "11px", background: "#ffffff", padding: "2px 8px", borderRadius: 4, fontWeight: 700, border: "1px solid var(--line)" }}>
                      {d.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--slate)", marginTop: 4, lineHeight: 1.4 }}>
                    {d.desc}
                  </div>
                </div>
                <div style={{
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  border: isSelected ? `6px solid ${d.color}` : "2px solid var(--line)",
                  background: "#ffffff",
                  flexShrink: 0,
                  marginLeft: 12,
                }} />
              </button>
            );
          })}
        </div>
      </div>

      {/* LANGUAGE SELECTION */}
      <div className="card" style={{ textAlign: "left", marginBottom: 28, background: "var(--surface)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div className="eyebrow" style={{ color: "var(--navy)" }}>2. Choose Intake Language</div>
          <span style={{ fontSize: "12px", color: "var(--slate-soft)" }}>Voice & text supported</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
          {LANGUAGES.map((l) => {
            const isSelected = language === l.code;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => setLanguage(l.code)}
                style={{
                  padding: "14px 16px",
                  borderRadius: "12px",
                  border: isSelected ? "2px solid var(--teal)" : "1.5px solid var(--line)",
                  background: isSelected ? "var(--teal)" : "var(--surface)",
                  color: isSelected ? "#ffffff" : "var(--ink)",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  boxShadow: isSelected ? "0 4px 14px rgba(14,124,123,0.25)" : "none",
                }}
              >
                <div style={{ fontSize: 18, fontWeight: 700 }}>{l.label}</div>
                <div style={{ fontSize: 11.5, opacity: isSelected ? 0.9 : 0.6, marginTop: 2 }}>{l.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      <button className="btn btn-primary" style={{ width: "100%", padding: "16px", fontSize: "16px", fontWeight: 700 }} onClick={begin}>
        Continue to Patient Identification ➔
      </button>

      <div style={{ textAlign: "center", marginTop: 14, fontSize: "12.5px", color: "var(--slate-soft)" }}>
        🔒 Protected under ABDM M1 Guidelines & Digital Personal Data Protection (DPDP) Act
      </div>
    </div>
  );
}
