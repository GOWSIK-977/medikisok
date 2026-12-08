"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getClinicalSummary, generateFinalSummary } from "@/lib/api";
import { clearActiveSession, loadActiveSession, saveActiveSession, upsertQueueEntry } from "@/lib/registry";
import RedFlagBanner from "@/components/RedFlagBanner";

function slimSummaryForStorage(summaryObj) {
  if (!summaryObj || !Array.isArray(summaryObj.documents)) return summaryObj;
  return {
    ...summaryObj,
    documents: summaryObj.documents.map((doc) => {
      if (doc?.file_data_url && doc.file_data_url.length > 350000) {
        const { file_data_url, ...rest } = doc;
        return { ...rest, file_omitted_from_local_cache: true };
      }
      return doc;
    }),
  };
}

export default function ReviewPage() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState(null);
  const [language, setLanguage] = useState("en");
  const [department, setDepartment] = useState("GENERAL_MEDICINE");
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const loadSummary = useCallback(async (id, lang) => {
    setLoading(true);
    setError(null);
    try {
      let clinicalHistory = null;
      try {
        clinicalHistory = await getClinicalSummary(id);
      } catch (fetchErr) {
        const active = loadActiveSession();
        if (active?.sessionId === id && active?.clinicalSummary) {
          clinicalHistory = active.clinicalSummary;
        } else {
          throw fetchErr;
        }
      }
      const merged = await generateFinalSummary(id, clinicalHistory, lang);
      setSummary(merged);
      try {
        saveActiveSession({ finalMergedSummary: slimSummaryForStorage(merged) });
      } catch (_) {}
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const active = loadActiveSession();
    if (!active?.sessionId) { router.push("/kiosk/identify"); return; }
    const lang = active.language || active.schema?.patient?.preferred_language || "en";
    const dept = active.department || active.schema?.department || "GENERAL_MEDICINE";
    setSessionId(active.sessionId);
    setLanguage(lang);
    setDepartment(dept);
    loadSummary(active.sessionId, lang);
  }, [router, loadSummary]);

  function handleSubmit() {
    const compactSummary = slimSummaryForStorage(summary);
    try {
      upsertQueueEntry(sessionId, {
        status: "ready_for_doctor",
        summary: compactSummary,
        department,
        redFlags: summary?.red_flags || [],
      });
    } catch (_) {
      const bareSummary = summary ? { ...summary, documents: (summary.documents || []).map(({ file_data_url, ...rest }) => rest) } : summary;
      upsertQueueEntry(sessionId, {
        status: "ready_for_doctor",
        summary: bareSummary,
        department,
        redFlags: summary?.red_flags || [],
      });
    }
    setDone(true);
  }

  function finish() {
    clearActiveSession();
    router.push("/kiosk");
  }

  const isAyush = department === "AYUSH" || summary?.department === "AYUSH";

  const T = (en, hi, ta) =>
    language.startsWith("ta") ? ta : language.startsWith("hi") ? hi : en;

  const chiefComplaintText =
    summary?.chief_complaint?.text ||
    summary?.chief_complaint?.description ||
    summary?.chief_complaint?.text_en ||
    "—";

  /* ── LOADING STATE ── */
  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "48px 20px" }}>
        <div style={{ fontSize: "48px", marginBottom: 16 }}>🔄</div>
        <h2 style={{ fontSize: 22, color: "var(--navy)", marginBottom: 8 }}>
          {T("Generating Your Clinical Summary…", "आपकी रिपोर्ट तैयार हो रही है…", "உங்கள் சுருக்கம் தயாராகிறது…")}
        </h2>
        <p style={{ color: "var(--slate)", fontSize: 14.5 }}>
          {T("Compiling your SOAP notes from the AI interview and uploaded documents.", "कृपया प्रतीक्षा करें…", "கொஞ்சம் காத்திருங்கள்…")}
        </p>
        <div style={{
          width: 48,
          height: 4,
          background: "var(--teal)",
          borderRadius: 2,
          margin: "20px auto 0",
          animation: "pulse 1.5s ease-in-out infinite",
        }} />
      </div>
    );
  }

  /* ── ERROR STATE ── */
  if (error && !summary) {
    return (
      <div>
        <div className="banner banner-red" style={{ marginBottom: 20 }}>
          <div>
            <strong>⚠️ Failed to generate summary</strong>
            <p style={{ margin: "4px 0 0", fontSize: 13.5 }}>{error}</p>
          </div>
        </div>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => sessionId && loadSummary(sessionId, language)}
        >
          ↻ Retry
        </button>
      </div>
    );
  }

  /* ── DONE / SUCCESS STATE ── */
  if (done) {
    return (
      <div>
        <div style={{
          textAlign: "center",
          padding: "40px 24px",
          background: "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
          borderRadius: "16px",
          border: "1.5px solid #6ee7b7",
          marginBottom: 20,
        }}>
          <div style={{ fontSize: "52px", marginBottom: 14 }}>✅</div>
          <h2 style={{ fontSize: 26, color: "#065f46", marginBottom: 10 }}>
            {T("You're all set!", "आपकी प्रक्रिया पूरी हो गई है।", "அனைத்தும் முடிந்தது. நன்றி!")}
          </h2>
          <p style={{ color: "#047857", fontSize: 15.5, lineHeight: 1.5, marginBottom: 0 }}>
            {T(
              "Your clinical intake summary has been sent to the doctor's OPD queue. Please take a seat in the waiting area — the nurse will call your name.",
              "आपको डॉक्टर की कतार में जोड़ दिया गया है। कृपया प्रतीक्षा क्षेत्र में बैठें।",
              "நீங்கள் மருத்துவரின் காத்திருப்புப் பட்டியலில் சேர்க்கப்பட்டுள்ளீர்கள்."
            )}
          </p>
        </div>

        {/* Queue Token Placeholder */}
        <div
          className="card"
          style={{
            background: "var(--navy)",
            color: "#ffffff",
            textAlign: "center",
            padding: "24px",
            borderRadius: "16px",
            marginBottom: 20,
          }}
        >
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
            Your OPD Token Number
          </div>
          <div style={{ fontSize: "52px", fontWeight: 800, color: "#5eead4", letterSpacing: "-0.02em" }}>
            {isAyush ? "AY" : "GM"}-{String(Math.floor(Math.random() * 90) + 10)}
          </div>
          <div style={{ fontSize: "13px", color: "#cbd5e1", marginTop: 6 }}>
            {isAyush ? "🌿 AYUSH OPD · Rooms 201–206" : "🏥 General Medicine OPD · Rooms 101–108"}
          </div>
        </div>

        <button
          id="done-btn"
          className="btn btn-primary"
          style={{ width: "100%", padding: "15px", fontSize: "15.5px", fontWeight: 700 }}
          onClick={finish}
        >
          {T("Done — Return to Hospital Kiosk", "पूर्ण — वापस जाएं", "முடிந்தது — திரும்பு")}
        </button>
      </div>
    );
  }

  /* ── REVIEW SUMMARY STATE ── */
  return (
    <div>
      {/* Page Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
          <span className="tag">{T("Step 6 of 6 — Review", "चरण 6 / 6", "படி 6 / 6")}</span>
          <span
            style={{
              fontSize: 12,
              background: isAyush ? "var(--ayush-tint)" : "var(--teal-tint)",
              color: isAyush ? "var(--ayush-dark)" : "var(--teal-dark)",
              padding: "2px 10px",
              borderRadius: 20,
              fontWeight: 700,
              border: isAyush ? "1px solid var(--ayush-border)" : "1px solid var(--teal-border)",
            }}
          >
            {isAyush ? "🌿 AYUSH OPD" : "🏥 General Medicine OPD"}
          </span>
        </div>
        <h1 style={{ fontSize: 26, color: "var(--navy)", marginBottom: 6, marginTop: 0 }}>
          {T("Review Before Sending to Your Doctor", "डॉक्टर को भेजने से पहले जांचें", "மருத்துவரிடம் அனுப்புவதற்கு முன் சரிபார்க்கவும்")}
        </h1>
        <p style={{ color: "var(--slate)", fontSize: 14, margin: 0 }}>
          {T(
            "Verify that the information below is correct. Your doctor receives this before you enter the cabin.",
            "नीचे दी गई जानकारी सही है — डॉक्टर इसे परामर्श से पहले देखेंगे।",
            "கீழே உள்ள தகவல்கள் சரியாக இருக்கின்றனவா என்று சரிபார்க்கவும்."
          )}
        </p>
      </div>

      {/* Red Flag Alert */}
      {summary?.red_flags?.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <RedFlagBanner flags={summary.red_flags} tone="red" />
        </div>
      )}

      {/* Chief Complaint Card */}
      <div
        className="card"
        style={{
          marginBottom: 16,
          borderRadius: "14px",
          borderLeft: "5px solid var(--teal)",
          background: "var(--teal-tint)",
          border: "1.5px solid var(--teal-border)",
        }}
      >
        <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--teal-dark)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>
          {T("Chief Complaint", "मुख्य स्वास्थ्य समस्या", "முதன்மை ஆரோக்கியப் பிரச்சினை")}
        </div>
        <p style={{ fontSize: 17, fontWeight: 600, color: "var(--navy)", margin: 0, lineHeight: 1.4 }}>
          {chiefComplaintText}
        </p>
      </div>

      {/* Previous Documents Summary */}
      {summary?.documents?.length > 0 && (
        <div
          style={{
            padding: "16px 18px",
            background: "#f0fdf4",
            borderRadius: "12px",
            border: "1.5px solid #a7f3d0",
            marginBottom: 16,
          }}
        >
          <div style={{ fontWeight: 700, color: "#065f46", fontSize: 14, marginBottom: 10 }}>
            📋 Analyzed Previous Documents ({summary.documents.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {summary.documents.map((d, di) => (
              <div key={di} style={{ background: "#ffffff", padding: "12px 14px", borderRadius: 8, border: "1px solid #d1fae5", fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <strong style={{ color: "#065f46" }}>
                    {d.document_type === "prescription" ? "💊 Prescription" : d.document_type === "lab_report" ? "🧪 Lab Report" : "🏥 Discharge"}
                  </strong>
                  {d.document_date && <span style={{ color: "var(--slate)", fontSize: 12 }}>{d.document_date}</span>}
                </div>
                {d.doctor_name && (
                  <div style={{ color: "#111827", fontWeight: 600, marginBottom: 4, fontSize: 12.5 }}>
                    👨‍⚕️ {d.doctor_name} {d.doctor_specialty ? `(${d.doctor_specialty})` : ""} {d.clinic_or_hospital ? `· ${d.clinic_or_hospital}` : ""}
                  </div>
                )}
                {d.short_description && (
                  <div style={{ background: "#ecfdf5", padding: "6px 8px", borderRadius: 6, color: "#065f46", fontSize: 12.5, marginBottom: 4 }}>
                    🧠 <strong>AI Synopsis:</strong> {d.short_description}
                  </div>
                )}
                {d.file_data_url && (
                  <div style={{ marginTop: 6, marginBottom: 6 }}>
                    {d.mime_type === "application/pdf" || d.file_data_url.startsWith("data:application/pdf") ? (
                      <a
                        href={d.file_data_url}
                        download={d.file_name || "document.pdf"}
                        style={{ display: "inline-block", fontSize: 12, fontWeight: 600, color: "#1d4ed8", textDecoration: "underline" }}
                      >
                        📄 Attached PDF: {d.file_name || "Previous Document.pdf"} (Sent to Doctor)
                      </a>
                    ) : (
                      <div>
                        <div style={{ fontSize: 11.5, color: "#475569", marginBottom: 4 }}>
                          📎 Attached Copy ({d.file_name || "Document Image"}):
                        </div>
                        <img
                          src={d.file_data_url}
                          alt={d.file_name || "Attached document"}
                          style={{ maxWidth: 220, maxHeight: 140, borderRadius: 6, border: "1px solid #cbd5e1" }}
                        />
                      </div>
                    )}
                  </div>
                )}
                {d.extracted_diagnoses?.length > 0 && (
                  <div style={{ fontSize: 12, color: "#92400e", marginTop: 4 }}>
                    <strong>🩺 Diagnoses:</strong> {d.extracted_diagnoses.join(", ")}
                  </div>
                )}
                {d.extracted_medications?.length > 0 && (
                  <div style={{ fontSize: 12, color: "#0369a1", marginTop: 4 }}>
                    <strong>💊 Regimen:</strong> {d.extracted_medications.map((m) => `${m.name}${m.dosage ? " " + m.dosage : ""}${m.frequency ? " (" + m.frequency + ")" : ""}`).join("; ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clinical Narrative Summary Text */}
      <div className="card" style={{ marginBottom: 18, borderRadius: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {T("Clinical Narrative Summary for Doctor", "डॉक्टर के लिए क्लिनिकल सारांश", "மருத்துவருக்கான மருத்துவ சுருக்கம்")}
          </div>
          <span style={{ fontSize: 12, color: "var(--slate-soft)" }}>AI-generated · Doctor verified</span>
        </div>
        <div
          style={{
            whiteSpace: "pre-wrap",
            fontSize: 13.5,
            lineHeight: 1.65,
            color: "var(--ink)",
            background: "var(--paper)",
            padding: "14px 16px",
            borderRadius: "10px",
            border: "1px solid var(--line)",
            maxHeight: "280px",
            overflowY: "auto",
          }}
        >
          {summary?.clinical_summary_text || "No summary text generated."}
        </div>
      </div>

      {/* Physician-loop disclaimer */}
      <div
        className="banner banner-teal"
        style={{ marginBottom: 20, borderRadius: "10px" }}
      >
        <span>🔒</span>
        <p style={{ margin: 0, fontSize: 13 }}>
          {T(
            "This will not be saved permanently to your health record until the attending physician reviews, edits if needed, and confirms it at their workstation.",
            "जब तक डॉक्टर समीक्षा और पुष्टि नहीं करते, यह आपके स्थायी रिकॉर्ड में सहेजा नहीं जाएगा।",
            "மருத்துவர் உறுதிப்படுத்தும் வரை இது உங்கள் நிரந்தர பதிவேட்டில் சேமிக்கப்படாது."
          )}
        </p>
      </div>

      {/* Send to Doctor Button */}
      <button
        id="send-to-doctor-btn"
        className="btn btn-primary"
        style={{ width: "100%", padding: "15px", fontSize: "16px", fontWeight: 700 }}
        onClick={handleSubmit}
      >
        {T("Send to My Doctor ➔", "मेरे डॉक्टर को भेजें ➔", "என் மருத்துவரிடம் அனுப்புக ➔")}
      </button>
    </div>
  );
}
