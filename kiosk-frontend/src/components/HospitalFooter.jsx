"use client";

import Link from "next/link";
import HospitalLogo from "@/components/HospitalLogo";

export default function HospitalFooter() {
  return (
    <footer style={{ background: "#0a192f", color: "#e2e8f0", borderTop: "1px solid #1e293b", marginTop: "auto" }}>
      {/* Upper Footer with Department & Services links */}
      <div className="container" style={{ padding: "60px 20px 40px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 36, marginBottom: 40 }}>
          {/* Col 1: Institute Brand & Address */}
          <div>
            <div style={{ marginBottom: 16 }}>
              <HospitalLogo size="md" lightTheme={true} showSubtitle={false} href="/" />
            </div>
            <p style={{ color: "#94a3b8", fontSize: "14px", lineHeight: 1.6, marginBottom: 16 }}>
              All India Institute of Ayurveda & Apex Medical Center. Smart, multilingual, voice-guided patient self-registration and triage kiosk for General Medicine and AYUSH OPDs.
            </p>
            <div style={{ fontSize: "13px", color: "#cbd5e1", lineHeight: 1.6 }}>
              <div>📍 Mathura Road, Gautampuri, Sarita Vihar, New Delhi - 110076</div>
              <div>📞 24/7 Helpline: 1800-11-2233 / (011) 2999-7800</div>
              <div>✉️ contact@aiia.gov.in / triage@medikiosk.gov.in</div>
            </div>
          </div>

          {/* Col 2: Clinical OPD Specialties */}
          <div>
            <h4 style={{ color: "#ffffff", fontSize: 16, marginBottom: 16 }}>OPD Specialties</h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10, fontSize: "14px", color: "#94a3b8" }}>
              <li>🏥 General Medicine OPD (Cabin 101–108)</li>
              <li>🌿 AYUSH & Ayurveda OPD (Dashavidha Pariksha)</li>
              <li>❤️ Cardiology & Thoracic Screening (Cabin 204)</li>
              <li>👶 Pediatrics & Child Welfare Clinic</li>
              <li>🦴 Orthopedics & Joint Care</li>
              <li>🧠 Neurology & Cognitive Medicine</li>
            </ul>
          </div>

          {/* Col 3: Digital Health & Portals */}
          <div>
            <h4 style={{ color: "#ffffff", fontSize: 16, marginBottom: 16 }}>Digital Portals</h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10, fontSize: "14px" }}>
              <li>
                <Link href="/kiosk" style={{ color: "#5eead4", fontWeight: 600 }}>
                  ➔ Patient Self-Check-in Kiosk
                </Link>
              </li>
              <li>
                <Link href="/dashboard" style={{ color: "#93c5fd", fontWeight: 600 }}>
                  ➔ Doctor & OPD Queue Portal
                </Link>
              </li>
              <li>
                <a href="https://abha.abdm.gov.in" target="_blank" rel="noreferrer" style={{ color: "#cbd5e1" }}>
                  Ayushman Bharat (ABHA) Registration
                </a>
              </li>
              <li>
                <Link href="/kiosk/identify" style={{ color: "#cbd5e1" }}>
                  Verify ABHA Health Card (14-Digit)
                </Link>
              </li>
              <li>
                <span style={{ color: "#64748b" }}>HL7 FHIR Health Data Exchange Standard</span>
              </li>
            </ul>
          </div>

          {/* Col 4: Emergency & Accreditations */}
          <div>
            <h4 style={{ color: "#ffffff", fontSize: 16, marginBottom: 16 }}>Accreditations & Standards</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "13px", color: "#94a3b8" }}>
              <div style={{ background: "rgba(255,255,255,0.05)", padding: "10px 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.1)" }}>
                <strong style={{ color: "#86efac" }}>✓ ABDM Compliant (M1, M2, M3)</strong>
                <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                  Fully integrated with National Health Authority digital sandbox.
                </p>
              </div>
              <div style={{ background: "rgba(255,255,255,0.05)", padding: "10px 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.1)" }}>
                <strong style={{ color: "#fef08a" }}>⭐ Ministry of Ayush & AIIA</strong>
                <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                  Developed for SIH26047 clinical triage innovation.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Disclaimer Ribbon */}
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 24, paddingBottom: 24, fontSize: "12px", color: "#64748b", lineHeight: 1.6 }}>
          <strong>Medical Notice:</strong> MediKiosk is an AI-assisted patient registration and clinical history intake system. The AI does not provide final diagnoses or prescribe medications autonomously. All collected data, SOCRATES parameters, and Dashavidha Pariksha observations are verified by a Registered Medical Practitioner prior to consultation and entry into electronic health records.
        </div>

        {/* Bottom Bar */}
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, fontSize: "12.5px", color: "#64748b" }}>
          <div>
            © {new Date().getFullYear()} All India Institute of Ayurveda (AIIA). All Rights Reserved.
          </div>
          <div style={{ display: "flex", gap: 16 }}>
            <span>Privacy Policy (DPDP Act)</span>
            <span>Terms of Service</span>
            <span>ABDM Health ID Guidelines</span>
            <span>Patient Charter of Rights</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
