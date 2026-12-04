"use client";

import { useState, useRef } from "react";
import Link from "next/link";

const THEME_PRESETS = [
  {
    id: "teal",
    name: "AIIA Hospital Teal",
    badge: "General OPD",
    primary: "#0e7c7b",
    light: "#14b8a6",
    glow: "rgba(20, 184, 166, 0.55)",
    tint: "#e6f6f5",
    accent: "#5eead4",
    beacon: "#2dd4bf",
  },
  {
    id: "ayush",
    name: "AYUSH Ayurvedic Emerald",
    badge: "10-Fold Pariksha",
    primary: "#15803d",
    light: "#10b981",
    glow: "rgba(16, 185, 129, 0.55)",
    tint: "#f0fdf4",
    accent: "#86efac",
    beacon: "#4ade80",
  },
  {
    id: "blue",
    name: "Apex Cardiology Blue",
    badge: "Clinical Specialty",
    primary: "#1d4ed8",
    light: "#3b82f6",
    glow: "rgba(59, 130, 246, 0.55)",
    tint: "#eff6ff",
    accent: "#93c5fd",
    beacon: "#60a5fa",
  },
  {
    id: "amber",
    name: "Express Triage Gold",
    badge: "Fast-Track",
    primary: "#b45309",
    light: "#f59e0b",
    glow: "rgba(245, 158, 11, 0.55)",
    tint: "#fffbeb",
    accent: "#fde68a",
    beacon: "#fbbf24",
  },
];

export default function SmartKioskVisual({ onSelectTheme, activePresetId = "teal" }) {
  const [activeTheme, setActiveTheme] = useState(
    THEME_PRESETS.find((t) => t.id === activePresetId) || THEME_PRESETS[0]
  );
  const [activeFeature, setActiveFeature] = useState("ocr"); // 'ocr' | 'mic' | 'card' | 'vitals'
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const [isHovered, setIsHovered] = useState(false);
  const cardRef = useRef(null);

  function handleMouseMove(e) {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePos({ x, y });
  }

  function handleThemeChange(t) {
    setActiveTheme(t);
    if (onSelectTheme) onSelectTheme(t);
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setMousePos({ x: 50, y: 50 });
      }}
      className="kiosk-visual-frame"
      style={{
        position: "relative",
        borderRadius: "28px",
        background: "linear-gradient(145deg, #091528 0%, #0d223f 50%, #081220 100%)",
        border: `1.5px solid ${activeTheme.light}40`,
        boxShadow: `0 24px 60px rgba(9, 21, 40, 0.4), 0 0 45px ${activeTheme.glow}`,
        padding: "26px",
        color: "#ffffff",
        overflow: "hidden",
        transition: "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      {/* Dynamic Specular Light Follower (Reacts to Mouse Position) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle 320px at ${mousePos.x}% ${mousePos.y}%, ${activeTheme.glow}, transparent 70%)`,
          pointerEvents: "none",
          opacity: isHovered ? 0.85 : 0.45,
          transition: "opacity 0.3s ease",
          zIndex: 1,
        }}
      />

      {/* Cyber Grid Lines in Background */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)`,
          backgroundSize: "28px 28px",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* Content Container */}
      <div style={{ position: "relative", zIndex: 2 }}>
        {/* Top Header Bar: Terminal ID & Theme Switcher Lights */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 20,
            paddingBottom: 16,
            borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          {/* Terminal Identifier & Status Light */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* Top Beacon Pulse LED */}
            <div style={{ position: "relative", width: 14, height: 14 }}>
              <div
                style={{
                  position: "absolute",
                  inset: -4,
                  borderRadius: "50%",
                  background: activeTheme.beacon,
                  opacity: 0.6,
                  filter: "blur(4px)",
                  animation: "pulseBeacon 1.5s infinite",
                }}
              />
              <div
                style={{
                  position: "relative",
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  background: activeTheme.beacon,
                  boxShadow: `0 0 10px ${activeTheme.beacon}`,
                }}
              />
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: "14px", fontWeight: 800, letterSpacing: "0.02em" }}>
                  SMART TERMINAL #04
                </span>
                <span
                  style={{
                    fontSize: "10.5px",
                    background: `${activeTheme.light}25`,
                    color: activeTheme.accent,
                    border: `1px solid ${activeTheme.light}50`,
                    padding: "1px 6px",
                    borderRadius: 4,
                    fontWeight: 700,
                  }}
                >
                  LIVE SYSTEM
                </span>
              </div>
              <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                ABDM Level 2 · AI Diagnostic Engine Active
              </div>
            </div>
          </div>

          {/* Interactive Theme Color Connector (Lights up the image to match theme!) */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: "11px", color: "#cbd5e1", marginRight: 4 }}>
              Theme Light:
            </span>
            {THEME_PRESETS.map((t) => {
              const selected = activeTheme.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleThemeChange(t)}
                  title={`Connect ${t.name}`}
                  style={{
                    width: selected ? 28 : 20,
                    height: 20,
                    borderRadius: 10,
                    background: t.light,
                    border: selected ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.3)",
                    boxShadow: selected ? `0 0 12px ${t.light}` : "none",
                    cursor: "pointer",
                    transition: "all 0.25s ease",
                    padding: 0,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Central Smart Kiosk Chassis & Interactive Screen */}
        <div
          style={{
            background: "linear-gradient(180deg, rgba(15, 30, 56, 0.9) 0%, rgba(10, 20, 38, 0.95) 100%)",
            borderRadius: "18px",
            border: `1.5px solid ${activeTheme.light}45`,
            boxShadow: `inset 0 1px 3px rgba(255,255,255,0.2), 0 12px 30px rgba(0,0,0,0.4)`,
            padding: "20px",
            position: "relative",
            backdropFilter: "blur(10px)",
          }}
        >
          {/* Top Camera & Voice Sensor Bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
              background: "rgba(0,0,0,0.35)",
              padding: "8px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            {/* Left Dual Stereo Mic Pod with Audio Wave Lights */}
            <div
              onClick={() => setActiveFeature("mic")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: activeFeature === "mic" ? "#22c55e" : activeTheme.light,
                  boxShadow: `0 0 8px ${activeTheme.light}`,
                }}
              />
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#cbd5e1" }}>
                AI VOICE MIC
              </span>
              {/* Sound Wave Bars */}
              <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 12 }}>
                {[10, 16, 8, 14, 18, 11, 7].map((h, i) => (
                  <span
                    key={i}
                    style={{
                      width: 2.5,
                      height: `${h}px`,
                      background: activeTheme.accent,
                      borderRadius: 1,
                      animation: `audioWaveBar 1.2s ease-in-out infinite alternate ${i * 0.15}s`,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* AI Vision Sensor / Kiosk Cam */}
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: "#0284c7",
                  border: "2px solid #38bdf8",
                  boxShadow: "0 0 8px #38bdf8",
                  animation: "pulse 2s infinite",
                }}
              />
              <span style={{ fontSize: "10.5px", color: "#94a3b8" }}>GEMINI VISION CAM</span>
            </div>

            {/* Department Tag */}
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                color: activeTheme.accent,
                background: `${activeTheme.light}20`,
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${activeTheme.light}40`,
              }}
            >
              {activeTheme.badge}
            </span>
          </div>

          {/* Central Medical Display: Real-time ECG & Vitals Screen */}
          <div
            onClick={() => setActiveFeature("vitals")}
            style={{
              background: "rgba(3, 10, 24, 0.85)",
              borderRadius: "14px",
              padding: "16px 18px",
              border: `1px solid ${activeTheme.light}30`,
              marginBottom: 16,
              cursor: "pointer",
              position: "relative",
              overflow: "hidden",
            }}
          >
            {/* Holographic Scanline Overlay */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(20, 184, 166, 0.04) 3px, rgba(20, 184, 166, 0.04) 4px)",
                pointerEvents: "none",
              }}
            />

            {/* Screen Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: "12px", color: activeTheme.accent, fontWeight: 700 }}>
                  PATIENT VITALS TELEMETRY
                </span>
                <span style={{ fontSize: "10px", background: "rgba(22, 163, 74, 0.2)", color: "#4ade80", padding: "1px 6px", borderRadius: 4 }}>
                  ● NORMAL
                </span>
              </div>
              <div style={{ fontSize: "11.5px", color: "#94a3b8", fontFamily: "var(--font-mono)" }}>
                HR: <strong style={{ color: "#ffffff" }}>74 BPM</strong> · SPO2: <strong style={{ color: "#38bdf8" }}>99%</strong>
              </div>
            </div>

            {/* Dynamic Real-Time Animated ECG Waveform */}
            <div style={{ position: "relative", height: 42, width: "100%", overflow: "hidden" }}>
              <svg
                width="100%"
                height="100%"
                viewBox="0 0 600 50"
                preserveAspectRatio="none"
                style={{ overflow: "visible" }}
              >
                <path
                  d="M0,25 L120,25 L135,10 L150,40 L165,5 L180,45 L195,25 L320,25 L335,10 L350,40 L365,5 L380,45 L395,25 L520,25 L535,10 L550,40 L565,5 L580,45 L595,25 L600,25"
                  fill="none"
                  stroke={activeTheme.light}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    filter: `drop-shadow(0 0 6px ${activeTheme.light})`,
                    animation: "ecgFlowMove 4s linear infinite",
                  }}
                />
              </svg>

              {/* Glowing Pulse Scanner Dot */}
              <div
                style={{
                  position: "absolute",
                  top: "35%",
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#ffffff",
                  boxShadow: `0 0 10px ${activeTheme.accent}, 0 0 18px #ffffff`,
                  animation: "travelDot 4s linear infinite",
                }}
              />
            </div>
          </div>

          {/* Bottom Dual Interactive Bays: Optical Prescription Scanner + Biometric ABHA Pad */}
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 12 }}>
            {/* Bay 1: Optical Prescription Scanner with Animated Laser Light Bar */}
            <div
              onClick={() => setActiveFeature("ocr")}
              style={{
                background: "rgba(6, 17, 34, 0.8)",
                borderRadius: "12px",
                border: activeFeature === "ocr" ? `1.5px solid ${activeTheme.light}` : "1px solid rgba(255,255,255,0.08)",
                boxShadow: activeFeature === "ocr" ? `0 0 20px ${activeTheme.glow}` : "none",
                padding: "12px 14px",
                position: "relative",
                cursor: "pointer",
                overflow: "hidden",
                transition: "all 0.3s ease",
              }}
            >
              {/* Active Sweeping Laser Light Bar */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  height: 3,
                  background: `linear-gradient(90deg, transparent, ${activeTheme.beacon}, #ffffff, ${activeTheme.beacon}, transparent)`,
                  boxShadow: `0 0 12px ${activeTheme.beacon}, 0 0 24px ${activeTheme.light}`,
                  animation: "laserBarSweep 2.8s ease-in-out infinite",
                  zIndex: 3,
                }}
              />

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: "11.5px", fontWeight: 700, color: activeTheme.accent }}>
                  📄 PRESCRIPTION OCR SCANNER
                </span>
                <span style={{ fontSize: "10px", color: "#4ade80", fontWeight: 700 }}>
                  ACTIVE
                </span>
              </div>

              <div style={{ fontSize: "11px", color: "#cbd5e1", lineHeight: 1.4 }}>
                Instant AI extraction of past medicines, dosages & doctor signatures.
              </div>

              <div
                style={{
                  marginTop: 8,
                  fontSize: "10px",
                  color: "#94a3b8",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  background: "rgba(255,255,255,0.05)",
                  padding: "2px 6px",
                  borderRadius: 4,
                }}
              >
                <span>⚡ Laser Ready</span>
                <span>· Gemini Vision 1.5</span>
              </div>
            </div>

            {/* Bay 2: ABHA RFID / Biometric Contact Pad with Concentric Pulse Rings */}
            <div
              onClick={() => setActiveFeature("card")}
              style={{
                background: "rgba(6, 17, 34, 0.8)",
                borderRadius: "12px",
                border: activeFeature === "card" ? `1.5px solid ${activeTheme.light}` : "1px solid rgba(255,255,255,0.08)",
                boxShadow: activeFeature === "card" ? `0 0 20px ${activeTheme.glow}` : "none",
                padding: "12px 14px",
                position: "relative",
                cursor: "pointer",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                transition: "all 0.3s ease",
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontSize: "11.5px", fontWeight: 700, color: activeTheme.accent }}>
                    🪪 ABHA NFC / CARD TAP
                  </span>
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "#38bdf8",
                      boxShadow: "0 0 6px #38bdf8",
                    }}
                  />
                </div>
                <div style={{ fontSize: "11px", color: "#cbd5e1" }}>
                  14-digit Ayushman Bharat ID sync & ABDM token issuance.
                </div>
              </div>

              {/* Concentric Light Rings */}
              <div
                style={{
                  marginTop: 10,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                  height: 24,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    border: `1.5px solid ${activeTheme.light}`,
                    animation: "pulseRing 2s cubic-bezier(0, 0.2, 0.8, 1) infinite",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    border: `1.5px solid ${activeTheme.accent}`,
                    animation: "pulseRing 2s cubic-bezier(0, 0.2, 0.8, 1) infinite 0.6s",
                  }}
                />
                <span style={{ fontSize: "10px", color: activeTheme.accent, fontWeight: 700 }}>
                  (( TAP CARD ))
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Interactive Feature Chips */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 8,
            marginTop: 16,
          }}
        >
          {[
            { id: "ocr", label: "Optical OCR", icon: "📄" },
            { id: "mic", label: "Voice AI Mic", icon: "🎙️" },
            { id: "card", label: "ABHA Sync", icon: "🪪" },
            { id: "vitals", label: "ECG Vitals", icon: "❤️" },
          ].map((item) => {
            const isAct = activeFeature === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveFeature(item.id)}
                style={{
                  background: isAct ? `${activeTheme.light}30` : "rgba(255, 255, 255, 0.05)",
                  border: isAct ? `1.5px solid ${activeTheme.light}` : "1px solid rgba(255, 255, 255, 0.1)",
                  color: isAct ? "#ffffff" : "#cbd5e1",
                  borderRadius: "8px",
                  padding: "8px 6px",
                  fontSize: "11px",
                  fontWeight: isAct ? 700 : 500,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  boxShadow: isAct ? `0 0 12px ${activeTheme.glow}` : "none",
                  transition: "all 0.2s ease",
                }}
              >
                <span>{item.icon}</span>
                <span className="hide-mobile">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Direct Action Link from the visual */}
        <div style={{ marginTop: 18, textAlign: "center" }}>
          <Link
            href="/kiosk"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: `linear-gradient(135deg, ${activeTheme.primary} 0%, ${activeTheme.light} 100%)`,
              color: "#ffffff",
              padding: "10px 22px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: 700,
              textDecoration: "none",
              boxShadow: `0 6px 20px ${activeTheme.glow}`,
              border: `1px solid rgba(255,255,255,0.3)`,
              transition: "transform 0.2s ease, box-shadow 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px) scale(1.03)";
              e.currentTarget.style.boxShadow = `0 10px 28px ${activeTheme.glow}`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "none";
              e.currentTarget.style.boxShadow = `0 6px 20px ${activeTheme.glow}`;
            }}
          >
            <span>Touch to Launch Terminal Walkthrough</span>
            <span>➔</span>
          </Link>
        </div>
      </div>

      {/* Animation Styles */}
      <style jsx>{`
        @keyframes pulseBeacon {
          0%, 100% {
            opacity: 0.4;
            transform: scale(0.9);
          }
          50% {
            opacity: 1;
            transform: scale(1.4);
          }
        }
        @keyframes audioWaveBar {
          0% {
            transform: scaleY(0.4);
          }
          100% {
            transform: scaleY(1.3);
          }
        }
        @keyframes ecgFlowMove {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-33.33%);
          }
        }
        @keyframes travelDot {
          0% {
            left: 0%;
          }
          100% {
            left: 100%;
          }
        }
        @keyframes laserBarSweep {
          0% {
            top: 0%;
            opacity: 0.9;
          }
          50% {
            top: 92%;
            opacity: 1;
          }
          100% {
            top: 0%;
            opacity: 0.9;
          }
        }
        @keyframes pulseRing {
          0% {
            transform: scale(0.6);
            opacity: 1;
          }
          100% {
            transform: scale(2.2);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
