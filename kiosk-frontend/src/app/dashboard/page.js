"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import HospitalHeader from "@/components/HospitalHeader";
import HospitalFooter from "@/components/HospitalFooter";
import { getQueue, clearQueueKeepLast5 } from "@/lib/registry";

const STATUS_LABEL = {
  in_progress: "Intake in progress",
  interview_complete: "Interview complete",
  documents_uploaded: "Documents uploaded",
  ready_for_doctor: "Ready for consultation",
  confirmed: "Consultation confirmed",
};

const STATUS_COLOR = {
  in_progress: "#64748b",
  interview_complete: "#0284c7",
  documents_uploaded: "#7c3aed",
  ready_for_doctor: "#b45309",
  confirmed: "#059669",
};

const STATUS_BG = {
  in_progress: "#f1f5f9",
  interview_complete: "#e0f2fe",
  documents_uploaded: "#f3e8ff",
  ready_for_doctor: "#fef3c7",
  confirmed: "#d1fae5",
};

export default function DashboardPage() {
  const [queue, setQueue] = useState([]);
  const [deptFilter, setDeptFilter] = useState("ALL");

  function refresh() {
    setQueue(getQueue().slice(0, 10));
  }

  function handleTrimQueue() {
    setQueue(clearQueueKeepLast5());
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 3000);
    return () => clearInterval(interval);
  }, []);

  const filteredQueue = queue.filter((p) => {
    if (deptFilter === "ALL") return true;
    return (p.department || "GENERAL_MEDICINE") === deptFilter;
  });

  const waitingCount = queue.filter((p) => p.status !== "confirmed").length;
  const redFlagCount = queue.filter((p) => p.redFlags?.length > 0 && p.status !== "confirmed").length;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--paper)" }}>
      <HospitalHeader />

      <main style={{ maxWidth: 1040, margin: "0 auto", padding: "40px 20px", width: "100%", flex: 1 }}>
        {/* Top Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16, marginBottom: 28 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="tag" style={{ background: "#e0f2fe", color: "#0369a1", borderColor: "#bae6fd" }}>
                Physician Portal
              </span>
              <span style={{ fontSize: "12px", color: "var(--slate-soft)" }}>
                ● Auto-refreshing every 3s
              </span>
            </div>
            <h1 style={{ fontSize: 32, marginTop: 6, marginBottom: 4, color: "var(--navy)" }}>
              OPD Patient Triage Queue
            </h1>
            <p style={{ color: "var(--slate)", fontSize: 14.5, margin: 0 }}>
              Review structured intake summaries, SOCRATES parameters, AYUSH Dashavidha Pariksha, and previous prescription OCR reports.
            </p>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button className="btn btn-secondary btn-sm" onClick={handleTrimQueue} title="Clear older records to maintain performance">
              🧹 Trim Queue
            </button>
            <button className="btn btn-primary btn-sm" onClick={refresh}>
              ↻ Refresh Now
            </button>
          </div>
        </div>

        {/* Live Queue Metrics Summary Bar */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 28 }}>
          <div className="card" style={{ padding: "16px 20px", borderLeft: "4px solid var(--teal)" }}>
            <div style={{ fontSize: 12, color: "var(--slate-soft)", textTransform: "uppercase", fontWeight: 700 }}>
              Total in Waiting Queue
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--navy)", marginTop: 4 }}>
              {waitingCount} <span style={{ fontSize: 13, fontWeight: 500, color: "var(--slate)" }}>patients</span>
            </div>
          </div>

          <div className="card" style={{ padding: "16px 20px", borderLeft: "4px solid #dc2626" }}>
            <div style={{ fontSize: 12, color: "#991b1b", textTransform: "uppercase", fontWeight: 700 }}>
              Critical Red-Flag Triage
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#dc2626", marginTop: 4 }}>
              {redFlagCount} <span style={{ fontSize: 13, fontWeight: 500, color: "var(--slate)" }}>urgent</span>
            </div>
          </div>

          <div className="card" style={{ padding: "16px 20px", borderLeft: "4px solid #16a34a" }}>
            <div style={{ fontSize: 12, color: "#166534", textTransform: "uppercase", fontWeight: 700 }}>
              Consultations Finished
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#16a34a", marginTop: 4 }}>
              {queue.filter((p) => p.status === "confirmed").length} <span style={{ fontSize: 13, fontWeight: 500, color: "var(--slate)" }}>signed off</span>
            </div>
          </div>
        </div>

        {/* Department Filter Pills */}
        <div style={{ display: "flex", gap: 8, marginBottom: 20, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)", marginRight: 6 }}>Filter OPD:</span>
          {[
            { id: "ALL", label: "All Departments" },
            { id: "GENERAL_MEDICINE", label: "🏥 General Medicine" },
            { id: "AYUSH", label: "🌿 AYUSH Ayurveda" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setDeptFilter(f.id)}
              style={{
                padding: "6px 14px",
                borderRadius: 20,
                fontSize: 13,
                fontWeight: 600,
                border: deptFilter === f.id ? "1.5px solid var(--teal)" : "1.5px solid var(--line)",
                background: deptFilter === f.id ? "var(--teal)" : "var(--surface)",
                color: deptFilter === f.id ? "#ffffff" : "var(--ink)",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Empty State */}
        {filteredQueue.length === 0 && (
          <div className="card" style={{ textAlign: "center", padding: "50px 20px", color: "var(--slate)" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
            <h3 style={{ fontSize: 18, color: "var(--navy)", marginBottom: 6 }}>No patients currently waiting in this queue</h3>
            <p style={{ fontSize: 14, maxWidth: 440, margin: "0 auto 20px" }}>
              Patients who complete their intake at any hospital kiosk will immediately appear here with real-time triage tags.
            </p>
            <Link href="/kiosk" className="btn btn-secondary btn-sm">
              Launch Test Kiosk Intake ➔
            </Link>
          </div>
        )}

        {/* Patient Queue Cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filteredQueue.map((p) => {
            const urgent = p.redFlags?.length > 0 && p.status !== "confirmed";
            const isAyush = p.department === "AYUSH";
            const statusColor = STATUS_COLOR[p.status] || "var(--slate)";
            const statusBg = STATUS_BG[p.status] || "var(--line-light)";

            return (
              <Link
                key={p.sessionId}
                href={`/dashboard/patient/${p.sessionId}`}
                className="card card-hover"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  textDecoration: "none",
                  color: "inherit",
                  borderColor: urgent ? "#fca5a5" : "var(--line)",
                  background: urgent ? "#fff5f5" : "#ffffff",
                  padding: "18px 22px",
                }}
              >
                {/* Left urgency colored strip */}
                <div
                  style={{
                    width: 5,
                    height: 52,
                    borderRadius: 4,
                    background: urgent ? "#dc2626" : isAyush ? "var(--ayush)" : "var(--teal)",
                    flexShrink: 0,
                  }}
                />

                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, fontSize: 17, color: "var(--navy)" }}>
                      {p.name || "Unnamed patient"}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: "2px 8px",
                        borderRadius: 4,
                        fontWeight: 700,
                        background: isAyush ? "var(--ayush-tint)" : "var(--teal-tint)",
                        color: isAyush ? "var(--ayush-dark)" : "var(--teal-dark)",
                        border: isAyush ? "1px solid var(--ayush-border)" : "1px solid var(--teal-border)",
                      }}
                    >
                      {isAyush ? "🌿 AYUSH OPD" : "🏥 General Medicine"}
                    </span>
                    {p.language && p.language !== "en" && (
                      <span style={{ fontSize: 11, background: "#f1f5f9", color: "#475569", padding: "2px 6px", borderRadius: 4 }}>
                        {p.language === "hi" ? "हिन्दी" : "தமிழ்"}
                      </span>
                    )}
                  </div>

                  <div style={{ color: "var(--slate)", fontSize: 13.5 }}>
                    {p.age ? `${p.age} yrs` : ""} {p.gender ? `· ${p.gender}` : ""} {p.abhaId ? `· ABHA: ${p.abhaId}` : ""}
                  </div>
                </div>

                {urgent && (
                  <span
                    style={{
                      background: "#fee2e2",
                      color: "#b91c1c",
                      border: "1px solid #fca5a5",
                      padding: "6px 12px",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <span>🚨</span> RED FLAG
                  </span>
                )}

                <div style={{ textAlign: "right" }}>
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: 12,
                      fontWeight: 700,
                      color: statusColor,
                      background: statusBg,
                      padding: "5px 12px",
                      borderRadius: 20,
                    }}
                  >
                    {STATUS_LABEL[p.status] || p.status}
                  </span>
                  <div style={{ fontSize: 11, color: "var(--slate-light)", marginTop: 4 }}>
                    Click to review case ➔
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </main>

      <HospitalFooter />
    </div>
  );
}
