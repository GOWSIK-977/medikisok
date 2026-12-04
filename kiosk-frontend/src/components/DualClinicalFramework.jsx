"use client";

import { useState } from "react";
import Link from "next/link";

const SOCRATES_ITEMS = [
  {
    key: "S",
    title: "Site",
    subtitle: "Anatomical Location",
    desc: "Precise organ & quadrant coordinate mapping",
    detail: "Identifies whether pain is localized, retrosternal, epigastric, or diffuse across dermatomes.",
    badge: "Anatomy",
  },
  {
    key: "O",
    title: "Onset",
    subtitle: "Timeline & Velocity",
    desc: "Acute vs insidious progression speed",
    detail: "Distinguishes abrupt catastrophic events (e.g. vascular) from gradual inflammatory conditions.",
    badge: "Timeline",
  },
  {
    key: "C",
    title: "Character",
    subtitle: "Sensation Quality",
    desc: "Burning, throbbing, dull ache, or colicky",
    detail: "Differentiates neuropathic burning, somatic throbbing, visceral colicky spasms, or ischemic pressure.",
    badge: "Sensory",
  },
  {
    key: "R",
    title: "Radiation",
    subtitle: "Referred Pain Path",
    desc: "Spread to jaw, shoulder, back, or groin",
    detail: "Captures dermatomal radiation paths crucial for cardiac (left arm/jaw) and biliary/renal colic triage.",
    badge: "Pathway",
  },
  {
    key: "A",
    title: "Associations",
    subtitle: "Concomitant Signs",
    desc: "Diaphoresis, nausea, fever, dyspnea",
    detail: "Identifies systemic autonomic responses that trigger emergency hospital red-flag escalations.",
    badge: "Systemic",
  },
  {
    key: "T",
    title: "Time Course",
    subtitle: "Temporal Pattern",
    desc: "Diurnal spikes, episodic vs persistent",
    detail: "Tracks periodicity, morning stiffness, nocturnal awakenings, and post-prandial timeline.",
    badge: "Periodicity",
  },
  {
    key: "E",
    title: "Exacerbating",
    subtitle: "Relieving Factors",
    desc: "Postural, exertion, food, breathing",
    detail: "Evaluates triggers like deep inspiration (pleuritic), supine posture (pericarditis), or walking.",
    badge: "Modulation",
  },
  {
    key: "S",
    title: "Severity",
    subtitle: "VAS 1–10 Pain Scale",
    desc: "Objective clinical scoring & distress",
    detail: "Directly mapped to WHO analgesic ladder and emergency nurse triage priority flags.",
    badge: "Score 1-10",
  },
];

const AYUSH_ITEMS = [
  {
    num: "01",
    sanskrit: "Deha Prakriti",
    title: "Thermal & Doshic Traits",
    desc: "Innate baseline constitution (Vata · Pitta · Kapha)",
    detail: "Assesses genetic bio-energetic predominance, thermal sensitivity, and metabolic phenotype.",
    tag: "Tridosha",
  },
  {
    num: "02",
    sanskrit: "Vikriti",
    title: "Current Pathology",
    desc: "Active doshic imbalance & manifestation",
    detail: "Maps contemporary symptoms to specific dosha aggravation (e.g. Vata dry pain vs Pitta inflammation).",
    tag: "Pathology",
  },
  {
    num: "03",
    sanskrit: "Sara",
    title: "Dhatu Tissue Integrity",
    desc: "Excellence of 7 vital tissue systems",
    detail: "Evaluates Rasa (plasma), Rakta (blood), Mamsa (muscle), Meda, Asthi, Majja, and Shukra vitality.",
    tag: "7 Dhatus",
  },
  {
    num: "04",
    sanskrit: "Samhanana",
    title: "Body Compactness",
    desc: "Skeletal symmetry & musculoskeletal firmness",
    detail: "Biomechanical structure examination for physical robustness and postural equilibrium.",
    tag: "Structure",
  },
  {
    num: "05",
    sanskrit: "Pramana",
    title: "Anthropometric Measures",
    desc: "Objective height, weight, BMI & proportions",
    detail: "Classical anatomical proportionality assessment linked with modern physiological anthropometry.",
    tag: "Biometrics",
  },
  {
    num: "06",
    sanskrit: "Satmya",
    title: "Adaptability & Habituation",
    desc: "Therapeutic dietary & climatic tolerance",
    detail: "Determines individual compatibility with medicines, herbs, diet habits, and weather changes.",
    tag: "Tolerance",
  },
  {
    num: "07",
    sanskrit: "Sattva",
    title: "Mental Resilience",
    desc: "Psychological stamina, sleep & stressors",
    detail: "Classifies mental fortitude into Pravara (high), Madhya (moderate), or Avara (low endurance).",
    tag: "Mind/Nidra",
  },
  {
    num: "08",
    sanskrit: "Ahara-Shakti",
    title: "Digestive Fire (Agni)",
    desc: "Appetite, metabolism & digestive power",
    detail: "Examines Abhyavaharana (food intake capacity) and Jarana (digestion efficiency) — Samagni vs Tikshnagni.",
    tag: "Metabolic Fire",
  },
  {
    num: "09",
    sanskrit: "Vyayama-Shakti",
    title: "Physical Stamina",
    desc: "Cardiorespiratory endurance & work capacity",
    detail: "Tests exertion tolerance, oxygen debt recovery, and daily functional mobility.",
    tag: "Endurance",
  },
  {
    num: "10",
    sanskrit: "Vaya & Koshtha",
    title: "Age & Bowel Dynamics",
    desc: "Chronological phase & bowel evacuation",
    detail: "Integrates pediatric/adult/geriatric pharmacology with Krura, Madhyama, or Mridu bowel response.",
    tag: "Age/Evacuation",
  },
];

export default function DualClinicalFramework() {
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'socrates' | 'ayush'
  const [hoveredSocrates, setHoveredSocrates] = useState(0);
  const [hoveredAyush, setHoveredAyush] = useState(0);
  const [severityScore, setSeverityScore] = useState(6);

  return (
    <div style={{ position: "relative" }}>
      {/* Top Interactive Mode Switcher with Dynamic Ambient Lights */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 36,
        }}
      >
        {[
          { id: "all", label: "Unified Integrative View", code: "DUAL" },
          { id: "socrates", label: "General Medicine: SOCRATES", code: "MODERN" },
          { id: "ayush", label: "AYUSH: Dashavidha Pariksha", code: "HERITAGE" },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 20px",
                borderRadius: "999px",
                fontSize: "13.5px",
                fontWeight: 700,
                cursor: "pointer",
                background: isActive
                  ? "linear-gradient(135deg, #0d1e38 0%, #17325c 100%)"
                  : "#ffffff",
                color: isActive ? "#ffffff" : "var(--navy)",
                border: isActive ? "1.5px solid #14b8a6" : "1.5px solid var(--line)",
                boxShadow: isActive
                  ? "0 8px 24px rgba(20, 184, 166, 0.28), 0 0 16px rgba(20, 184, 166, 0.25)"
                  : "0 2px 8px rgba(15, 23, 42, 0.04)",
                transform: isActive ? "scale(1.03)" : "none",
                transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 800,
                  fontFamily: "var(--font-mono)",
                  padding: "2px 6px",
                  borderRadius: 4,
                  background: isActive ? "rgba(20, 184, 166, 0.25)" : "var(--paper)",
                  color: isActive ? "#5eead4" : "var(--teal)",
                  border: isActive ? "1px solid rgba(45, 212, 191, 0.4)" : "1px solid var(--line)",
                }}
              >
                {tab.code}
              </span>
              <span>{tab.label}</span>
              {isActive && (
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: "#2dd4bf",
                    boxShadow: "0 0 8px #2dd4bf",
                    display: "inline-block",
                    animation: "pulse 1.5s infinite",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Framework Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            activeTab === "all"
              ? "repeat(auto-fit, minmax(340px, 1fr))"
              : "1fr",
          gap: 28,
          alignItems: "stretch",
        }}
      >
        {/* ========================================================================= */}
        {/* PANEL 1: MODERN MEDICINE - SOCRATES PROTOCOL */}
        {/* ========================================================================= */}
        {(activeTab === "all" || activeTab === "socrates") && (
          <div
            className="framework-card"
            style={{
              position: "relative",
              borderRadius: "24px",
              background: "linear-gradient(170deg, #ffffff 0%, #f4fbfb 100%)",
              border: "2px solid #bce5e3",
              boxShadow: "0 16px 40px rgba(14, 124, 123, 0.08), 0 0 24px rgba(20, 184, 166, 0.12)",
              padding: "28px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflow: "hidden",
              transition: "all 0.3s ease",
            }}
          >
            {/* Top Cyan/Teal Glowing Laser Light Beam */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 4,
                background: "linear-gradient(90deg, #0e7c7b, #14b8a6, #2dd4bf, #0e7c7b)",
                boxShadow: "0 0 12px #14b8a6, 0 0 20px #2dd4bf",
              }}
            />

            <div>
              {/* Header with High-Tech Diagnostic Stethoscope Pod (NOT EMOJI) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 20,
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  {/* Custom High-Tech Medical Pod */}
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: "14px",
                      background: "linear-gradient(135deg, #072626 0%, #0d3837 100%)",
                      border: "1.5px solid #2dd4bf",
                      boxShadow: "0 0 16px rgba(20, 184, 166, 0.45)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                      <circle cx="16" cy="16" r="13" stroke="#2dd4bf" strokeWidth="1.5" strokeDasharray="3 2" />
                      <path d="M16 6V26M6 16H26" stroke="#5eead4" strokeWidth="2.4" strokeLinecap="round" />
                      <circle cx="16" cy="16" r="4" fill="#0f172a" stroke="#ffffff" strokeWidth="1.5" />
                    </svg>
                  </div>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <h3 style={{ fontSize: "20px", fontWeight: 800, color: "var(--navy)", margin: 0 }}>
                        SOCRATES Protocol
                      </h3>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          background: "#e6f6f5",
                          color: "#0e7c7b",
                          padding: "2px 8px",
                          borderRadius: 4,
                          border: "1px solid #bce5e3",
                        }}
                      >
                        Evidence-Based
                      </span>
                    </div>
                    <div style={{ fontSize: "12.5px", color: "var(--slate)", marginTop: 2 }}>
                      Modern Clinical Symptom History Taking & Pain Mapping
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#0e7c7b",
                    background: "rgba(20, 184, 166, 0.12)",
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: "1px solid rgba(20, 184, 166, 0.3)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#14b8a6", boxShadow: "0 0 6px #14b8a6" }} />
                  8 Clinical Nodes
                </div>
              </div>

              {/* 8 Reactive SOCRATES Nodes Grid (Replaces plain bullet points) */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 10,
                  marginBottom: 20,
                }}
              >
                {SOCRATES_ITEMS.map((item, idx) => {
                  const isHover = hoveredSocrates === idx;
                  return (
                    <div
                      key={item.title}
                      onMouseEnter={() => setHoveredSocrates(idx)}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "12px",
                        background: isHover ? "#ffffff" : "rgba(255,255,255,0.7)",
                        border: isHover ? "1.5px solid #14b8a6" : "1px solid #e2e8f0",
                        boxShadow: isHover ? "0 6px 16px rgba(14, 124, 123, 0.15), 0 0 10px rgba(20, 184, 166, 0.2)" : "none",
                        transform: isHover ? "translateY(-2px)" : "none",
                        transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {/* Glowing Letter Badge */}
                          <span
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: "6px",
                              background: isHover ? "linear-gradient(135deg, #0e7c7b, #14b8a6)" : "#0f172a",
                              color: "#ffffff",
                              fontSize: "11px",
                              fontWeight: 800,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontFamily: "var(--font-mono)",
                              boxShadow: isHover ? "0 0 8px #14b8a6" : "none",
                            }}
                          >
                            {item.key}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: "13.5px", color: "var(--navy)" }}>
                            {item.title}
                          </span>
                        </div>
                        <span style={{ fontSize: "10px", color: "#0e7c7b", fontWeight: 700, background: "#e6f6f5", padding: "1px 6px", borderRadius: 4 }}>
                          {item.badge}
                        </span>
                      </div>
                      <div style={{ fontSize: "11.5px", color: "var(--slate)", lineHeight: 1.4 }}>
                        {item.desc}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reactive Interactive Clinical Severity Slider (VAS 1–10) */}
              <div
                style={{
                  background: "#081d2f",
                  borderRadius: "14px",
                  padding: "14px 18px",
                  color: "#ffffff",
                  marginBottom: 16,
                  border: "1px solid rgba(20, 184, 166, 0.3)",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.2)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "12px", fontWeight: 700 }}>
                    <span style={{ color: "#2dd4bf" }}>● VAS CLINICAL PAIN SCALE</span>
                    <span style={{ color: "#94a3b8" }}>· Interactive Simulator</span>
                  </div>
                  <div style={{ fontSize: "12px", color: "#cbd5e1" }}>
                    Selected Score: <strong style={{ color: severityScore > 7 ? "#f87171" : "#5eead4", fontSize: "14px" }}>{severityScore} / 10</strong>
                  </div>
                </div>

                {/* Range Bar */}
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={severityScore}
                  onChange={(e) => setSeverityScore(Number(e.target.value))}
                  style={{
                    width: "100%",
                    accentColor: severityScore > 7 ? "#ef4444" : "#14b8a6",
                    cursor: "pointer",
                  }}
                />

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#94a3b8", marginTop: 4 }}>
                  <span>1 (Mild)</span>
                  <span>4 (Moderate)</span>
                  <span>7 (Severe - Alert)</span>
                  <span>10 (Emergency Triage)</span>
                </div>
              </div>
            </div>

            {/* Active Highlight Drawer */}
            <div
              style={{
                background: "rgba(14, 124, 123, 0.08)",
                border: "1px solid #bce5e3",
                borderRadius: "12px",
                padding: "12px 16px",
                fontSize: "12.5px",
                color: "var(--navy)",
              }}
            >
              <strong style={{ color: "#0e7c7b" }}>Node Focus ({SOCRATES_ITEMS[hoveredSocrates].title}):</strong>{" "}
              {SOCRATES_ITEMS[hoveredSocrates].detail}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PANEL 2: AYUSH AYURVEDA - DASHAVIDHA PARIKSHA (10-FOLD) */}
        {/* ========================================================================= */}
        {(activeTab === "all" || activeTab === "ayush") && (
          <div
            className="framework-card"
            style={{
              position: "relative",
              borderRadius: "24px",
              background: "linear-gradient(170deg, #ffffff 0%, #f4fdf6 100%)",
              border: "2px solid #bbf7d0",
              boxShadow: "0 16px 40px rgba(21, 128, 61, 0.08), 0 0 24px rgba(16, 185, 129, 0.12)",
              padding: "28px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflow: "hidden",
              transition: "all 0.3s ease",
            }}
          >
            {/* Top Emerald/Gold Glowing Laser Light Beam */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 4,
                background: "linear-gradient(90deg, #15803d, #10b981, #4ade80, #f59e0b, #15803d)",
                boxShadow: "0 0 12px #10b981, 0 0 20px #4ade80",
              }}
            />

            <div>
              {/* Header with High-Tech Sacred Geometry Pod (NOT EMOJI) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 20,
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  {/* Custom High-Tech Ayurvedic Lotus / Pariksha Pod */}
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: "14px",
                      background: "linear-gradient(135deg, #052615 0%, #0d3d23 100%)",
                      border: "1.5px solid #4ade80",
                      boxShadow: "0 0 16px rgba(16, 185, 129, 0.45)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                      <polygon points="16,3 27,9 27,23 16,29 5,23 5,9" stroke="#4ade80" strokeWidth="1.5" fill="none" />
                      <circle cx="16" cy="16" r="6" stroke="#86efac" strokeWidth="1.5" />
                      <circle cx="16" cy="16" r="2.5" fill="#facc15" />
                    </svg>
                  </div>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <h3 style={{ fontSize: "20px", fontWeight: 800, color: "var(--navy)", margin: 0 }}>
                        Dashavidha Pariksha
                      </h3>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          background: "#f0fdf4",
                          color: "#15803d",
                          padding: "2px 8px",
                          borderRadius: 4,
                          border: "1px solid #bbf7d0",
                        }}
                      >
                        AIIA Classical
                      </span>
                    </div>
                    <div style={{ fontSize: "12.5px", color: "var(--slate)", marginTop: 2 }}>
                      10-Fold Holistic Ayurvedic Clinical Examination
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#15803d",
                    background: "rgba(16, 185, 129, 0.12)",
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: "1px solid rgba(16, 185, 129, 0.3)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 6px #10b981" }} />
                  10 Pariksha Dimensions
                </div>
              </div>

              {/* 10 Reactive Pariksha Nodes Grid (Replaces plain bullet points) */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 10,
                  marginBottom: 20,
                }}
              >
                {AYUSH_ITEMS.map((item, idx) => {
                  const isHover = hoveredAyush === idx;
                  return (
                    <div
                      key={item.num}
                      onMouseEnter={() => setHoveredAyush(idx)}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "12px",
                        background: isHover ? "#ffffff" : "rgba(255,255,255,0.7)",
                        border: isHover ? "1.5px solid #10b981" : "1px solid #e2e8f0",
                        boxShadow: isHover ? "0 6px 16px rgba(21, 128, 61, 0.15), 0 0 10px rgba(16, 185, 129, 0.2)" : "none",
                        transform: isHover ? "translateY(-2px)" : "none",
                        transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {/* Glowing Number Badge */}
                          <span
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: "6px",
                              background: isHover ? "linear-gradient(135deg, #15803d, #10b981)" : "#0f2619",
                              color: "#ffffff",
                              fontSize: "11px",
                              fontWeight: 800,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontFamily: "var(--font-mono)",
                              boxShadow: isHover ? "0 0 8px #10b981" : "none",
                            }}
                          >
                            {item.num}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: "13px", color: "var(--navy)" }}>
                            {item.sanskrit}
                          </span>
                        </div>
                        <span style={{ fontSize: "10px", color: "#15803d", fontWeight: 700, background: "#f0fdf4", padding: "1px 6px", borderRadius: 4 }}>
                          {item.tag}
                        </span>
                      </div>
                      <div style={{ fontSize: "11.5px", color: "var(--slate)", lineHeight: 1.4 }}>
                        {item.title}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reactive Tridosha Energy Meter (Live Visual Energy Wheel) */}
              <div
                style={{
                  background: "#081d2f",
                  borderRadius: "14px",
                  padding: "14px 18px",
                  color: "#ffffff",
                  marginBottom: 16,
                  border: "1px solid rgba(16, 185, 129, 0.3)",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.2)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "12px", fontWeight: 700 }}>
                    <span style={{ color: "#4ade80" }}>● TRIDOSHA EQUILIBRIUM TELEMETRY</span>
                  </div>
                  <span style={{ fontSize: "11px", color: "#86efac", background: "rgba(16, 185, 129, 0.2)", padding: "1px 6px", borderRadius: 4 }}>
                    Samadosha Target
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                  {/* Vata */}
                  <div style={{ background: "rgba(255,255,255,0.06)", padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(56, 189, 248, 0.3)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#38bdf8", fontWeight: 700 }}>
                      <span>VATA</span>
                      <span>33%</span>
                    </div>
                    <div style={{ height: 4, background: "rgba(255,255,255,0.1)", borderRadius: 2, marginTop: 4 }}>
                      <div style={{ width: "33%", height: "100%", background: "#38bdf8", borderRadius: 2, boxShadow: "0 0 6px #38bdf8" }} />
                    </div>
                    <div style={{ fontSize: "9.5px", color: "#cbd5e1", marginTop: 2 }}>Air · Movement</div>
                  </div>

                  {/* Pitta */}
                  <div style={{ background: "rgba(255,255,255,0.06)", padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(245, 158, 11, 0.3)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#fbbf24", fontWeight: 700 }}>
                      <span>PITTA</span>
                      <span>35%</span>
                    </div>
                    <div style={{ height: 4, background: "rgba(255,255,255,0.1)", borderRadius: 2, marginTop: 4 }}>
                      <div style={{ width: "35%", height: "100%", background: "#fbbf24", borderRadius: 2, boxShadow: "0 0 6px #fbbf24" }} />
                    </div>
                    <div style={{ fontSize: "9.5px", color: "#cbd5e1", marginTop: 2 }}>Fire · Digestion</div>
                  </div>

                  {/* Kapha */}
                  <div style={{ background: "rgba(255,255,255,0.06)", padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(74, 222, 128, 0.3)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#4ade80", fontWeight: 700 }}>
                      <span>KAPHA</span>
                      <span>32%</span>
                    </div>
                    <div style={{ height: 4, background: "rgba(255,255,255,0.1)", borderRadius: 2, marginTop: 4 }}>
                      <div style={{ width: "32%", height: "100%", background: "#4ade80", borderRadius: 2, boxShadow: "0 0 6px #4ade80" }} />
                    </div>
                    <div style={{ fontSize: "9.5px", color: "#cbd5e1", marginTop: 2 }}>Water · Stability</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Highlight Drawer */}
            <div
              style={{
                background: "rgba(21, 128, 61, 0.08)",
                border: "1px solid #bbf7d0",
                borderRadius: "12px",
                padding: "12px 16px",
                fontSize: "12.5px",
                color: "var(--navy)",
              }}
            >
              <strong style={{ color: "#15803d" }}>Dimension Focus ({AYUSH_ITEMS[hoveredAyush].sanskrit}):</strong>{" "}
              {AYUSH_ITEMS[hoveredAyush].detail}
            </div>
          </div>
        )}
      </div>

      {/* Integrative Synthesis Banner Below */}
      <div
        style={{
          marginTop: 26,
          background: "linear-gradient(135deg, #091e38 0%, #0d274c 100%)",
          borderRadius: "16px",
          padding: "18px 24px",
          color: "#ffffff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          border: "1px solid rgba(45, 212, 191, 0.3)",
          boxShadow: "0 10px 30px rgba(9, 30, 56, 0.3), 0 0 20px rgba(20, 184, 166, 0.2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: "10px",
              background: "linear-gradient(135deg, #0e7c7b, #10b981)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 10px #14b8a6",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L15 9H22L16 14L18 21L12 17L6 21L8 14L2 9H9L12 2Z" fill="#ffffff" />
            </svg>
          </div>
          <div>
            <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#ffffff" }}>
              Unified AI Clinical Synthesis in Action
            </div>
            <div style={{ fontSize: "12px", color: "#cbd5e1", marginTop: 2 }}>
              Patients can describe symptoms in natural voice — the engine structures SOCRATES history for modern doctors and Prakriti assessment for AYUSH Vaidyas simultaneously.
            </div>
          </div>
        </div>

        <Link
          href="/kiosk"
          style={{
            background: "linear-gradient(135deg, #0e7c7b 0%, #14b8a6 100%)",
            color: "#ffffff",
            padding: "10px 20px",
            borderRadius: "999px",
            fontSize: "13px",
            fontWeight: 700,
            textDecoration: "none",
            boxShadow: "0 4px 14px rgba(20, 184, 166, 0.4)",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            whiteSpace: "nowrap",
          }}
        >
          <span>Experience Intake Flow</span>
          <span>➔</span>
        </Link>
      </div>
    </div>
  );
}
