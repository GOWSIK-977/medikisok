"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import HospitalHeader from "@/components/HospitalHeader";
import HospitalFooter from "@/components/HospitalFooter";
import SmartKioskVisual from "@/components/SmartKioskVisual";
import InteractiveStepsFlow from "@/components/InteractiveStepsFlow";
import DepartmentSpecialties from "@/components/DepartmentSpecialties";
import DualClinicalFramework from "@/components/DualClinicalFramework";
import { clearActiveSession, saveActiveSession } from "@/lib/registry";



const FAQS = [
  {
    q: "Do I need an ABHA (Ayushman Bharat Health Account) to use the kiosk?",
    a: "No, an ABHA ID is optional. If you have an ABHA number or address, MediKiosk will automatically pre-fill your demographic details and link your health records. If you do not have one, you can proceed as a guest or create one through the official ABDM portal.",
  },
  {
    q: "Can I speak to the kiosk in Hindi or Tamil?",
    a: "Yes! MediKiosk has full multimodal speech recognition and natural speech synthesis in Hindi, Tamil, and English. You can speak directly to the kiosk microphone or use touch buttons and quick-select symptom chips.",
  },
  {
    q: "Does the AI give me a final medical diagnosis or write prescriptions?",
    a: "No. MediKiosk is designed with a strict Physician-In-The-Loop architecture. The AI only collects your history and structures it into clinical SOAP notes. The attending doctor reviews, examines you, and makes 100% of diagnostic and treatment decisions.",
  },
  {
    q: "How does the prescription scanner work?",
    a: "You can hold your past paper prescription or lab report in front of the kiosk camera or upload a photo. The Gemini Vision OCR engine extracts previous doctor notes, medications, and dosages so your doctor knows your ongoing treatments.",
  },
  {
    q: "What happens if I have an emergency symptom like severe chest pain?",
    a: "MediKiosk continuously runs real-time red-flag detection. If an emergency condition is reported, the kiosk immediately activates a Red-Flag Alert, notifies the triage physician, and instructs you to proceed directly to Emergency Counter 1.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [selectedDept, setSelectedDept] = useState("GENERAL_MEDICINE");
  const [selectedLang, setSelectedLang] = useState("en");
  const [activeFaq, setActiveFaq] = useState(null);

  function startKioskDirect() {
    clearActiveSession();
    saveActiveSession({ language: selectedLang, department: selectedDept });
    router.push("/kiosk/identify");
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--paper)" }}>
      {/* Top Hospital Navigation */}
      <HospitalHeader />

      {/* Emergency Red-Flag Triage Ribbon */}
      <div style={{ background: "#dc2626", color: "#ffffff", padding: "10px 0", fontSize: "13.5px", fontWeight: 600 }}>
        <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: "16px" }}>🚨</span>
            <span>
              <strong>EMERGENCY TRIAGE NOTICE:</strong> Experiencing acute chest pain, shortness of breath, sudden weakness, or high fever with confusion? Bypass the kiosk and proceed immediately to <strong>Emergency Counter 1 (Room 101)</strong>.
            </span>
          </div>
          <span style={{ background: "rgba(255,255,255,0.2)", padding: "3px 10px", borderRadius: 4, fontSize: "12px", whiteSpace: "nowrap" }}>
            24/7 Red-Flag Protocol Active
          </span>
        </div>
      </div>

      {/* Hero Section */}
      <section style={{
        position: "relative",
        background: "linear-gradient(180deg, #ffffff 0%, #f0f7f7 100%)",
        borderBottom: "1px solid var(--line)",
        padding: "60px 0 70px",
        overflow: "hidden"
      }}>
        {/* Subtle decorative background circles */}
        <div style={{ position: "absolute", top: -100, right: -100, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(14,124,123,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: -80, left: -80, width: 350, height: 350, borderRadius: "50%", background: "radial-gradient(circle, rgba(29,104,216,0.06) 0%, transparent 70%)", pointerEvents: "none" }} />

        <div className="container" style={{ position: "relative", zIndex: 1 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 40, alignItems: "center" }}>
            
            {/* Left Hero Column */}
            <div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "var(--teal-tint)", border: "1px solid var(--teal-border)", padding: "6px 14px", borderRadius: 999, marginBottom: 18 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--teal)", animation: "pulse 1.5s infinite" }} />
                <span style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--teal-dark)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  AIIA Smart Healthcare Kiosk · SIH26047
                </span>
              </div>

              <h1 style={{ fontSize: "clamp(32px, 4.5vw, 48px)", lineHeight: 1.15, marginBottom: 18, color: "var(--navy)" }}>
                Smart Multilingual Patient Intake & AI Clinical Triage
              </h1>

              <p style={{ fontSize: "16.5px", color: "var(--slate)", lineHeight: 1.6, marginBottom: 28, maxWidth: 540 }}>
                Welcome to <strong>AIIA & Apex Medical Center</strong>. Skip long OPD queues with voice-assisted self-registration in <strong>English, हिन्दी, and தமிழ்</strong>, instant ABHA health record sync, prescription OCR scanning, and direct SOAP notes for your attending physician.
              </p>

              {/* Action Buttons */}
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 32 }}>
                <Link href="/kiosk" className="btn btn-primary btn-lg" style={{ boxShadow: "0 8px 24px rgba(14,124,123,0.35)" }}>
                  <span>🩺 Launch Patient Kiosk</span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </Link>

                <Link href="/dashboard" className="btn btn-secondary btn-lg">
                  <span>👨‍⚕️ Doctor OPD Queue</span>
                </Link>
              </div>

              {/* Trust Indicators */}
              <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap", fontSize: "13px", color: "var(--slate)", marginBottom: 24 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ color: "var(--teal)", fontSize: "16px" }}>✓</span>
                  <span>ABDM Level 1 & 2 Sync</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ color: "var(--teal)", fontSize: "16px" }}>✓</span>
                  <span>10-Fold Pariksha AYUSH</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ color: "var(--teal)", fontSize: "16px" }}>✓</span>
                  <span>100% Doctor Confirmed</span>
                </div>
              </div>

              {/* Express Patient Self-Check-in Mini Launcher */}
              <div style={{
                background: "#ffffff",
                border: "1.5px solid var(--teal-border)",
                borderRadius: "16px",
                padding: "18px 20px",
                boxShadow: "0 6px 20px rgba(14, 124, 123, 0.08)",
                maxWidth: 540,
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", display: "inline-block", animation: "pulse 1.5s infinite" }} />
                    <span style={{ fontSize: "12px", fontWeight: 800, color: "var(--navy)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      Fast-Track OPD Intake
                    </span>
                  </div>
                  <span style={{ fontSize: "11px", color: "var(--teal)", fontWeight: 600 }}>
                    Avg wait: <strong>3 mins</strong>
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                  <button
                    type="button"
                    onClick={() => setSelectedDept("GENERAL_MEDICINE")}
                    style={{
                      padding: "10px",
                      borderRadius: "10px",
                      border: selectedDept === "GENERAL_MEDICINE" ? "2px solid var(--teal)" : "1.5px solid var(--line)",
                      background: selectedDept === "GENERAL_MEDICINE" ? "var(--teal-tint)" : "var(--surface)",
                      textAlign: "left",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: "13.5px", color: "var(--navy)" }}>🏥 General OPD</div>
                    <div style={{ fontSize: "11px", color: "var(--slate)" }}>Modern Medicine</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedDept("AYUSH")}
                    style={{
                      padding: "10px",
                      borderRadius: "10px",
                      border: selectedDept === "AYUSH" ? "2px solid var(--ayush)" : "1.5px solid var(--line)",
                      background: selectedDept === "AYUSH" ? "var(--ayush-tint)" : "var(--surface)",
                      textAlign: "left",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: "13.5px", color: "#14532d" }}>🌿 AYUSH OPD</div>
                    <div style={{ fontSize: "11px", color: "var(--slate)" }}>Ayurveda & Pariksha</div>
                  </button>
                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <div style={{ display: "flex", gap: 4, flex: 1 }}>
                    {[
                      { code: "en", label: "EN" },
                      { code: "hi", label: "हिन्दी" },
                      { code: "ta", label: "தமிழ்" },
                    ].map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => setSelectedLang(l.code)}
                        style={{
                          flex: 1,
                          padding: "8px 4px",
                          borderRadius: "6px",
                          border: selectedLang === l.code ? "2px solid var(--teal)" : "1px solid var(--line)",
                          background: selectedLang === l.code ? "var(--teal)" : "var(--surface)",
                          color: selectedLang === l.code ? "#ffffff" : "var(--ink)",
                          fontWeight: 600,
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={startKioskDirect}
                    className="btn btn-primary"
                    style={{ padding: "8px 18px", fontSize: "13.5px", fontWeight: 700 }}
                  >
                    <span>Start Intake ➔</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Hero Column: The Flagship Interactive Smart Kiosk Terminal with Live Lights */}
            <div>
              <SmartKioskVisual />
            </div>

          </div>
        </div>
      </section>

      {/* Hospital Key Metrics Banner */}
      <section style={{ background: "var(--navy)", color: "#ffffff", padding: "36px 0" }}>
        <div className="container">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 24, textAlign: "center" }}>
            <div>
              <div style={{ fontSize: "36px", fontWeight: 800, color: "#5eead4", letterSpacing: "-0.02em" }}>&lt; 3 Min</div>
              <div style={{ fontSize: "14px", color: "#cbd5e1", marginTop: 4 }}>Average Intake Duration</div>
            </div>
            <div>
              <div style={{ fontSize: "36px", fontWeight: 800, color: "#93c5fd", letterSpacing: "-0.02em" }}>3 Languages</div>
              <div style={{ fontSize: "14px", color: "#cbd5e1", marginTop: 4 }}>English · हिन्दी · தமிழ் Voice AI</div>
            </div>
            <div>
              <div style={{ fontSize: "36px", fontWeight: 800, color: "#86efac", letterSpacing: "-0.02em" }}>10-Fold</div>
              <div style={{ fontSize: "14px", color: "#cbd5e1", marginTop: 4 }}>AYUSH Dashavidha Pariksha</div>
            </div>
            <div>
              <div style={{ fontSize: "36px", fontWeight: 800, color: "#fef08a", letterSpacing: "-0.02em" }}>100% Doctor</div>
              <div style={{ fontSize: "14px", color: "#cbd5e1", marginTop: 4 }}>Physician-In-The-Loop Sign-off</div>
            </div>
          </div>
        </div>
      </section>

      {/* OPD Clinical Specialties Section */}
      <section id="departments" style={{ padding: "80px 0", background: "#ffffff" }}>
        <div className="container">
          <div style={{ textAlign: "center", maxWidth: 650, margin: "0 auto 50px" }}>
            <span className="eyebrow" style={{ color: "var(--teal)" }}>Comprehensive Patient Care</span>
            <h2 style={{ fontSize: "34px", marginTop: 8, marginBottom: 12 }}>
              Hospital OPD Departments & Specialties
            </h2>
            <p style={{ color: "var(--slate)", fontSize: "15.5px" }}>
              Our outpatient departments feature seamless digital self-intake. Select your specialty below to view consultation hours and doctor roster.
            </p>
          </div>

          {/* Reactive & Responsive Department Specialties with Live Lighting Effects */}
          <DepartmentSpecialties />
        </div>
      </section>

      {/* How MediKiosk Works: The 5-Step Smart Patient Journey */}
      <section id="how-it-works" style={{ padding: "80px 0", background: "var(--paper)", borderTop: "1px solid var(--line)" }}>
        <div className="container">
          <div style={{ textAlign: "center", maxWidth: 650, margin: "0 auto 50px" }}>
            <span className="eyebrow" style={{ color: "var(--teal)" }}>Fast-Track Patient Flow</span>
            <h2 style={{ fontSize: "34px", marginTop: 8, marginBottom: 12 }}>
              How the Self-Check-in Kiosk Works
            </h2>
            <p style={{ color: "var(--slate)", fontSize: "15.5px" }}>
              A 5-step intuitive flow designed for patients of all ages, rural/urban backgrounds, and languages.
            </p>
          </div>

          {/* Interactive Reactive 5-Step Connected Lights Flow */}
          <InteractiveStepsFlow />
        </div>
      </section>

      {/* Dual Clinical Framework: General Medicine SOCRATES vs AYUSH Dashavidha Pariksha */}
      <section style={{ padding: "70px 0", background: "#ffffff", borderTop: "1px solid var(--line)" }}>
        <div className="container">
          <div style={{ textAlign: "center", maxWidth: 700, margin: "0 auto 40px" }}>
            <span className="eyebrow" style={{ color: "var(--ayush)" }}>Clinical Precision & Heritage</span>
            <h2 style={{ fontSize: "32px", marginTop: 8, marginBottom: 12 }}>
              Integrative Medicine: Dual Clinical Frameworks
            </h2>
            <p style={{ color: "var(--slate)", fontSize: "15px" }}>
              MediKiosk bridges modern evidence-based clinical case-taking with classical Ayurvedic diagnostics.
            </p>
          </div>

          {/* Reactive & Responsive Dual Clinical Framework (No Emojis, Live Lights, Interactive Simulators) */}
          <DualClinicalFramework />
        </div>
      </section>

      {/* Doctor Dashboard Preview & Live OPD Queue Banner */}
      <section style={{ padding: "60px 0", background: "linear-gradient(135deg, #0d1e38 0%, #1e3a63 100%)", color: "#ffffff" }}>
        <div className="container">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 36, alignItems: "center" }}>
            <div>
              <span style={{ background: "rgba(255,255,255,0.1)", color: "#93c5fd", padding: "4px 12px", borderRadius: 20, fontSize: "12px", fontWeight: 700, textTransform: "uppercase" }}>
                For Attending Doctors & OPD Staff
              </span>
              <h2 style={{ fontSize: "32px", color: "#ffffff", marginTop: 12, marginBottom: 16 }}>
                Real-Time Physician OPD Queue & Clinical Dashboard
              </h2>
              <p style={{ color: "#cbd5e1", fontSize: "15px", lineHeight: 1.6, marginBottom: 24 }}>
                Doctors enter the consultation cabin with 100% of the patient’s history already organized into standard SOAP notes, previous prescription medications extracted via OCR, and red flags highlighted.
              </p>
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                <Link href="/dashboard" className="btn btn-primary" style={{ background: "#2563eb", borderColor: "#2563eb" }}>
                  <span>Open Doctor Dashboard ➔</span>
                </Link>
                <Link href="/kiosk" className="btn btn-secondary" style={{ background: "rgba(255,255,255,0.1)", color: "#ffffff", borderColor: "rgba(255,255,255,0.2)" }}>
                  <span>Test Patient Flow</span>
                </Link>
              </div>
            </div>

            <div className="card" style={{ background: "rgba(255, 255, 255, 0.07)", backdropFilter: "blur(16px)", border: "1px solid rgba(255, 255, 255, 0.15)", color: "#ffffff", padding: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: 10 }}>
                <div style={{ fontWeight: 700, fontSize: "15px" }}>Live Queue Status (OPD Waiting Bay)</div>
                <span style={{ fontSize: "11px", background: "#10b981", color: "#ffffff", padding: "2px 8px", borderRadius: 4 }}>
                  ● LIVE SYNC
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "13.5px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", background: "rgba(255,255,255,0.05)", padding: "10px 12px", borderRadius: 6 }}>
                  <span>General Medicine Waiting:</span>
                  <strong style={{ color: "#5eead4" }}>4 Patients</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", background: "rgba(255,255,255,0.05)", padding: "10px 12px", borderRadius: 6 }}>
                  <span>AYUSH Ayurveda Waiting:</span>
                  <strong style={{ color: "#86efac" }}>2 Patients</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", background: "rgba(255,255,255,0.05)", padding: "10px 12px", borderRadius: 6 }}>
                  <span>Emergency Red Flags:</span>
                  <strong style={{ color: "#fca5a5" }}>0 Critical</strong>
                </div>
              </div>
              <div style={{ marginTop: 16, textAlign: "center" }}>
                <Link href="/dashboard" style={{ color: "#93c5fd", fontSize: "13px", fontWeight: 600, textDecoration: "underline" }}>
                  View full doctor waiting list and SOAP notes ➔
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Patient FAQs */}
      <section style={{ padding: "80px 0", background: "#ffffff" }}>
        <div className="container" style={{ maxWidth: 800 }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <span className="eyebrow" style={{ color: "var(--teal)" }}>Frequently Asked Questions</span>
            <h2 style={{ fontSize: "30px", marginTop: 8 }}>Got Questions About MediKiosk?</h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {FAQS.map((faq, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div
                  key={idx}
                  style={{
                    border: "1.5px solid var(--line)",
                    borderRadius: "12px",
                    overflow: "hidden",
                    background: isOpen ? "var(--teal-tint)" : "var(--surface)",
                    transition: "all 0.15s ease",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveFaq(isOpen ? null : idx)}
                    style={{
                      width: "100%",
                      padding: "16px 20px",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      cursor: "pointer",
                      fontSize: "15px",
                      fontWeight: 700,
                      color: "var(--navy)",
                    }}
                  >
                    <span>{faq.q}</span>
                    <span style={{ fontSize: "18px", color: "var(--teal)" }}>{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen && (
                    <div style={{ padding: "0 20px 18px", fontSize: "14px", color: "var(--slate)", lineHeight: 1.6 }}>
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Trust & Accreditations Section */}
      <section style={{ padding: "50px 0", background: "var(--paper)", borderTop: "1px solid var(--line)" }}>
        <div className="container" style={{ textAlign: "center" }}>
          <p className="eyebrow" style={{ color: "var(--slate-soft)", marginBottom: 20 }}>
            Trusted Government Accreditations & Research Affiliations
          </p>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 32, flexWrap: "wrap", opacity: 0.85 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: "14px", color: "var(--navy)" }}>
              <span>🌿</span> Ministry of Ayush, Govt. of India
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: "14px", color: "var(--navy)" }}>
              <span>🏥</span> AIIA New Delhi
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: "14px", color: "var(--navy)" }}>
              <span>🛡️</span> Ayushman Bharat (ABDM)
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: "14px", color: "var(--navy)" }}>
              <span>⭐</span> Smart India Hackathon (SIH26047)
            </div>
          </div>
        </div>
      </section>

      {/* Hospital Footer */}
      <HospitalFooter />
    </div>
  );
}
