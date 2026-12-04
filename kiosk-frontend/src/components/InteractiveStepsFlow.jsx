"use client";

import { useState } from "react";
import Link from "next/link";

const STEPS_DATA = [
  {
    step: "01",
    title: "ABHA & Patient Identity",
    tag: "ABDM Level 1 & 2",
    themeColor: "#0ea5e9", // Sky Blue
    glowColor: "rgba(14, 165, 233, 0.4)",
    desc: "Verify your 14-digit Ayushman Bharat ABHA ID or enter details as a guest patient. Syncs with ABDM registry securely.",
    details: "Supports Aadhaar OTP, ABHA QR Scan, or manual demographic entry. Syncs pre-existing diagnostic records into the local triage buffer with zero manual paper handling.",
    svgType: "idCard",
    metrics: "14-digit ABHA Sync · 100% Paperless",
  },
  {
    step: "02",
    title: "Digital Clinical Consent",
    tag: "DPDP Act Compliant",
    themeColor: "#10b981", // Emerald
    glowColor: "rgba(16, 185, 129, 0.4)",
    desc: "Read transparent privacy terms compliant with India's DPDP Act and ABDM M1 guidelines before beginning.",
    details: "Strict consent artifact generation compliant with National Health Authority guidelines. Patient grants explicit permission for AI speech synthesis and provisional SOAP note generation.",
    svgType: "consentShield",
    metrics: "DPDP 2023 · Explicit Consent Audit",
  },
  {
    step: "03",
    title: "Multilingual Voice Intake",
    tag: "Hindi · Tamil · English",
    themeColor: "#0e7c7b", // Hospital Teal
    glowColor: "rgba(14, 124, 123, 0.5)",
    desc: "Speak naturally in Hindi, Tamil, or English. The AI listens, asks targeted follow-ups, and detects emergency red flags in real-time.",
    details: "Bilingual clinical dialogue engine with SOCRATES pain mapping and AYUSH Dashavidha Pariksha. Auto-detects emergency red flags and reroutes critical patients immediately.",
    svgType: "voiceWave",
    metrics: "< 3 Min Voice Intake · Red-Flag Guard",
  },
  {
    step: "04",
    title: "Prescription & Lab OCR",
    tag: "Gemini Vision 1.5",
    themeColor: "#8b5cf6", // Purple / Violet
    glowColor: "rgba(139, 92, 246, 0.45)",
    desc: "Upload photos of past prescriptions or test reports. Gemini AI extracts medications, dosages, and diagnostic history.",
    details: "Optical camera scanner with integrated edge OCR. Parses handwritten prescriptions, past dosage schedules, and pathology reports to formulate past medical history.",
    svgType: "scannerLaser",
    metrics: "Active Laser Scan · Rx Extraction",
  },
  {
    step: "05",
    title: "Doctor SOAP Review & Token",
    tag: "Physician-In-The-Loop",
    themeColor: "#f59e0b", // Amber / Gold
    glowColor: "rgba(245, 158, 11, 0.45)",
    desc: "Review your structured intake summary and receive your OPD consultation token. Attending physician receives the full SOAP report.",
    details: "Instant print and digital token with room cabin assignment. SOAP clinical note is transmitted directly to the OPD Doctor Queue with provisional ICD-10 and NAMASTE codes.",
    svgType: "doctorToken",
    metrics: "Token Issued · Instant Doctor Queue",
  },
];

export default function InteractiveStepsFlow() {
  const [activeStep, setActiveStep] = useState(2); // Step 3 (Voice) active by default
  const [hoveredStep, setHoveredStep] = useState(null);
  const [selectedModal, setSelectedModal] = useState(null);

  const displayedStep = hoveredStep !== null ? hoveredStep : activeStep;

  function renderStepGraphic(type, color, isActive) {
    if (type === "idCard") {
      return (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <rect x="4" y="8" width="32" height="24" rx="5" fill="#0f172a" stroke={color} strokeWidth="1.8" />
          <circle cx="12" cy="18" r="4" fill={color} fillOpacity="0.8" />
          <rect x="20" y="14" width="12" height="3" rx="1.5" fill="#ffffff" />
          <rect x="20" y="20" width="8" height="2.5" rx="1.25" fill="#94a3b8" />
          <rect x="8" y="25" width="24" height="2.5" rx="1.25" fill={color} fillOpacity="0.4" />
          {/* NFC concentric waves */}
          <path d="M30 12C32 14 32 18 30 20" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity={isActive ? "1" : "0.5"} />
          <path d="M33 9C36 12 36 21 33 24" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity={isActive ? "1" : "0.3"} />
        </svg>
      );
    }
    if (type === "consentShield") {
      return (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <path d="M20 4L32 9V19C32 27 26.8 33.5 20 36C13.2 33.5 8 27 8 19V9L20 4Z" fill="#0f172a" stroke={color} strokeWidth="1.8" />
          <path d="M14 20L18 24L26 15" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {isActive && (
            <circle cx="20" cy="20" r="14" stroke={color} strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
          )}
        </svg>
      );
    }
    if (type === "voiceWave") {
      return (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <rect x="14" y="6" width="12" height="18" rx="6" fill="#0f172a" stroke={color} strokeWidth="1.8" />
          <path d="M8 18C8 24.6 13.4 30 20 30C26.6 30 32 24.6 32 18" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="20" y1="30" x2="20" y2="36" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <line x1="14" y1="36" x2="26" y2="36" stroke={color} strokeWidth="2" strokeLinecap="round" />
          {/* Sound waves */}
          <path d="M4 18C4 18 5 14 5 10" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity={isActive ? "1" : "0.4"} />
          <path d="M36 18C36 18 35 14 35 10" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity={isActive ? "1" : "0.4"} />
        </svg>
      );
    }
    if (type === "scannerLaser") {
      return (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <path d="M10 6C10 4.89543 10.8954 4 12 4H24L32 12V34C32 35.1046 31.1046 36 30 36H12C10.8954 36 10 35.1046 10 34V6Z" fill="#0f172a" stroke={color} strokeWidth="1.8" />
          <line x1="16" y1="16" x2="26" y2="16" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="22" x2="26" y2="22" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="28" x2="22" y2="28" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          {/* Laser scanning light bar */}
          <line x1="6" y1="20" x2="34" y2="20" stroke={color} strokeWidth="2" strokeDasharray={isActive ? "none" : "2 2"} style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
        </svg>
      );
    }
    // doctorToken
    return (
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="16" fill="#0f172a" stroke={color} strokeWidth="1.8" />
        <path d="M20 10V30M10 20H30" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="20" cy="20" r="6" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* Dynamic Animated Connecting Light Beam (Theme Light Conduit) */}
      <div
        style={{
          position: "relative",
          maxWidth: "100%",
          margin: "0 auto 28px",
          height: 12,
          display: "flex",
          alignItems: "center",
        }}
        className="hide-mobile"
      >
        {/* Base Track */}
        <div
          style={{
            position: "absolute",
            left: "8%",
            right: "8%",
            height: 3,
            background: "rgba(14, 124, 123, 0.15)",
            borderRadius: 999,
          }}
        />

        {/* Active Connected Glowing Beam */}
        <div
          style={{
            position: "absolute",
            left: "8%",
            width: `${((displayedStep + 1) / 5) * 84}%`,
            height: 3.5,
            background: `linear-gradient(90deg, #0ea5e9 0%, #10b981 30%, #0e7c7b 60%, #8b5cf6 85%, #f59e0b 100%)`,
            boxShadow: `0 0 12px ${STEPS_DATA[displayedStep].glowColor}, 0 0 20px ${STEPS_DATA[displayedStep].themeColor}`,
            borderRadius: 999,
            transition: "width 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        />

        {/* Traveling Light Photon Pulse */}
        <div
          style={{
            position: "absolute",
            left: `calc(8% + ${((displayedStep + 1) / 5) * 84}% - 8px)`,
            width: 14,
            height: 14,
            borderRadius: "50%",
            background: "#ffffff",
            boxShadow: `0 0 12px #ffffff, 0 0 22px ${STEPS_DATA[displayedStep].themeColor}`,
            transition: "left 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
            zIndex: 3,
          }}
        />
      </div>

      {/* 5 Reactive Step Cards Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 16,
          position: "relative",
          zIndex: 2,
        }}
      >
        {STEPS_DATA.map((s, idx) => {
          const isSelected = activeStep === idx;
          const isHover = hoveredStep === idx;
          const isLit = isSelected || isHover;

          return (
            <div
              key={s.step}
              onMouseEnter={() => setHoveredStep(idx)}
              onMouseLeave={() => setHoveredStep(null)}
              onClick={() => setActiveStep(idx)}
              className="step-card"
              style={{
                position: "relative",
                background: isLit
                  ? "linear-gradient(180deg, #ffffff 0%, #f7fdfd 100%)"
                  : "#ffffff",
                borderRadius: "16px",
                border: isLit
                  ? `2px solid ${s.themeColor}`
                  : "1.5px solid var(--line)",
                boxShadow: isLit
                  ? `0 14px 34px rgba(15, 23, 42, 0.1), 0 0 20px ${s.glowColor}`
                  : "0 2px 8px rgba(15, 23, 42, 0.04)",
                padding: "22px 18px",
                display: "flex",
                flexDirection: "column",
                cursor: "pointer",
                transform: isLit ? "translateY(-6px)" : "none",
                transition: "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
                overflow: "hidden",
              }}
            >
              {/* Top Card Ambient Light Glow Bar */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: isLit ? s.themeColor : "transparent",
                  boxShadow: isLit ? `0 0 10px ${s.themeColor}` : "none",
                  transition: "all 0.3s ease",
                }}
              />

              {/* Step Header with Custom SVG Pod and Step Badge */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                }}
              >
                {/* Reactive Icon Pod with Lighting */}
                <div
                  style={{
                    position: "relative",
                    width: 52,
                    height: 52,
                    borderRadius: "14px",
                    background: isLit
                      ? `linear-gradient(135deg, #091a2e 0%, #061120 100%)`
                      : "var(--paper)",
                    border: isLit
                      ? `1.5px solid ${s.themeColor}`
                      : "1px solid var(--line)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: isLit ? `0 0 14px ${s.glowColor}` : "none",
                    transition: "all 0.3s ease",
                  }}
                >
                  {renderStepGraphic(s.svgType, isLit ? s.themeColor : "#475569", isLit)}
                </div>

                {/* Step Number Tag with Pulse Light */}
                <div style={{ textAlign: "right" }}>
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 800,
                      color: isLit ? s.themeColor : "var(--slate-soft)",
                      fontFamily: "var(--font-mono)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      background: isLit ? `${s.themeColor}15` : "var(--paper)",
                      padding: "3px 8px",
                      borderRadius: 6,
                      border: isLit ? `1px solid ${s.themeColor}40` : "1px solid var(--line)",
                    }}
                  >
                    {isLit && (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: s.themeColor,
                          boxShadow: `0 0 6px ${s.themeColor}`,
                          display: "inline-block",
                        }}
                      />
                    )}
                    STEP {s.step}
                  </span>
                  <div
                    style={{
                      fontSize: "10px",
                      color: isLit ? s.themeColor : "var(--slate-soft)",
                      fontWeight: 600,
                      marginTop: 3,
                    }}
                  >
                    {s.tag}
                  </div>
                </div>
              </div>

              {/* Card Title */}
              <h4
                style={{
                  fontSize: "16px",
                  fontWeight: 700,
                  marginBottom: 8,
                  color: isLit ? "var(--navy)" : "var(--ink)",
                  letterSpacing: "-0.01em",
                }}
              >
                {s.title}
              </h4>

              {/* Description */}
              <p
                style={{
                  fontSize: "13px",
                  color: "var(--slate)",
                  lineHeight: 1.5,
                  margin: "0 0 14px",
                  flex: 1,
                }}
              >
                {s.desc}
              </p>

              {/* Metric Footer Pill */}
              <div
                style={{
                  fontSize: "11px",
                  color: isLit ? s.themeColor : "var(--slate-soft)",
                  fontWeight: 600,
                  background: isLit ? `${s.themeColor}12` : "rgba(241, 245, 249, 0.8)",
                  padding: "6px 10px",
                  borderRadius: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  border: isLit ? `1px solid ${s.themeColor}30` : "1px solid transparent",
                }}
              >
                <span>{s.metrics}</span>
                <span style={{ fontSize: "12px" }}>➔</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Step Highlight Showcase Bar */}
      <div
        style={{
          marginTop: 26,
          background: "linear-gradient(135deg, #091e38 0%, #0d264a 100%)",
          borderRadius: "16px",
          padding: "18px 24px",
          color: "#ffffff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          border: `1.5px solid ${STEPS_DATA[displayedStep].themeColor}50`,
          boxShadow: `0 10px 28px rgba(9, 30, 56, 0.25), 0 0 25px ${STEPS_DATA[displayedStep].glowColor}`,
          transition: "all 0.35s ease",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: "10px",
              background: STEPS_DATA[displayedStep].themeColor,
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: "16px",
              boxShadow: `0 0 12px ${STEPS_DATA[displayedStep].themeColor}`,
            }}
          >
            {STEPS_DATA[displayedStep].step}
          </div>
          <div>
            <div style={{ fontSize: "15px", fontWeight: 700, color: "#ffffff" }}>
              Active Flow Highlight: {STEPS_DATA[displayedStep].title}
            </div>
            <div style={{ fontSize: "12.5px", color: "#cbd5e1", marginTop: 2, maxWidth: 640 }}>
              {STEPS_DATA[displayedStep].details}
            </div>
          </div>
        </div>

        <Link
          href="/kiosk"
          className="btn btn-primary"
          style={{
            background: STEPS_DATA[displayedStep].themeColor,
            borderColor: STEPS_DATA[displayedStep].themeColor,
            color: "#ffffff",
            boxShadow: `0 4px 14px ${STEPS_DATA[displayedStep].glowColor}`,
            padding: "10px 20px",
            fontSize: "13.5px",
            fontWeight: 700,
            whiteSpace: "nowrap",
          }}
        >
          <span>Launch Step {STEPS_DATA[displayedStep].step} Intake</span>
          <span>➔</span>
        </Link>
      </div>
    </div>
  );
}
