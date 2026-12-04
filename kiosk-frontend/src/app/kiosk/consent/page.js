"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveActiveSession, loadActiveSession } from "@/lib/registry";

const CONSENT_POINTS = [
  {
    icon: "🎙️",
    title: "AI Clinical Interview",
    body: "An AI assistant will ask you questions about your current symptoms, past medical history, medications, and relevant lifestyle factors in your preferred language.",
  },
  {
    icon: "👨‍⚕️",
    title: "Physician Review — Always",
    body: "All information collected is reviewed and confirmed by your attending doctor before being used for clinical decisions. The AI does not diagnose you or prescribe treatment.",
  },
  {
    icon: "📄",
    title: "Shared with Your Doctor",
    body: "Your recorded history and any uploaded documents (prescriptions, lab reports) will be shown to the consulting physician in a structured SOAP format.",
  },
  {
    icon: "🛡️",
    title: "Privacy & ABDM Compliance",
    body: "Your data is protected under India's Digital Personal Data Protection (DPDP) Act 2023 and ABDM M1 health data exchange guidelines. You may withdraw at any time.",
  },
];

export default function ConsentPage() {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);

  function handleContinue() {
    const active = loadActiveSession();
    if (!active?.sessionId) {
      router.push("/kiosk/identify");
      return;
    }
    saveActiveSession({ consentGiven: true, consentAt: Date.now() });
    router.push("/kiosk/interview");
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <span className="tag" style={{ marginBottom: 8 }}>Step 3 of 6 — Consent</span>
        <h1 style={{ fontSize: 28, marginTop: 6, marginBottom: 6, color: "var(--navy)" }}>
          Before We Begin Your Intake
        </h1>
        <p style={{ color: "var(--slate)", fontSize: 15, margin: 0, lineHeight: 1.5 }}>
          Please read and understand the following before proceeding with your clinical history intake.
        </p>
      </div>

      {/* Consent Points */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
        {CONSENT_POINTS.map((point, i) => (
          <div
            key={i}
            className="card"
            style={{
              display: "flex",
              gap: 16,
              alignItems: "flex-start",
              padding: "18px 20px",
              border: "1.5px solid var(--line)",
              borderRadius: "12px",
            }}
          >
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: "10px",
                background: "var(--teal-tint)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                flexShrink: 0,
              }}
            >
              {point.icon}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "var(--navy)", marginBottom: 4 }}>
                {point.title}
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--slate)", lineHeight: 1.5 }}>
                {point.body}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* DPDP & ABDM Reference */}
      <div
        style={{
          background: "var(--blue-tint)",
          border: "1.5px solid var(--blue-border)",
          borderRadius: "12px",
          padding: "14px 18px",
          marginBottom: 22,
          fontSize: "13px",
          color: "#1e40af",
          lineHeight: 1.5,
        }}
      >
        <strong>⚖️ Legal Reference:</strong> Consent collected under Section 5 of the Digital Personal Data Protection Act (DPDP) 2023 & National Health Authority (NHA) ABDM M1 patient rights framework. You may withdraw consent and request data deletion at any OPD registration desk.
      </div>

      {/* Consent Checkbox */}
      <label
        style={{
          display: "flex",
          gap: 14,
          alignItems: "flex-start",
          marginBottom: 24,
          cursor: "pointer",
          padding: "16px 20px",
          background: agreed ? "var(--teal-tint)" : "var(--paper)",
          border: `1.5px solid ${agreed ? "var(--teal)" : "var(--line)"}`,
          borderRadius: "12px",
          transition: "all 0.15s ease",
        }}
      >
        <input
          type="checkbox"
          id="consent-checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          style={{ marginTop: 2, width: 20, height: 20, accentColor: "var(--teal)", cursor: "pointer" }}
        />
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: "var(--navy)" }}>
            I have read and understood all the above points
          </div>
          <div style={{ fontSize: 13, color: "var(--slate)", marginTop: 2 }}>
            I voluntarily consent to AI-assisted clinical history intake, with full physician review before any record is saved.
          </div>
        </div>
      </label>

      <button
        id="begin-interview-btn"
        className="btn btn-primary"
        style={{ width: "100%", padding: "15px", fontSize: "15.5px", fontWeight: 700 }}
        disabled={!agreed}
        onClick={handleContinue}
      >
        🎙️ I Agree — Begin AI Clinical Interview
      </button>

      <div style={{ textAlign: "center", marginTop: 12, fontSize: "12px", color: "var(--slate-soft)" }}>
        If you are unable to proceed, please speak to an OPD staff member at Counter 1.
      </div>
    </div>
  );
}
