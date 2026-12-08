"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadDocument } from "@/lib/api";
import { loadActiveSession, upsertQueueEntry } from "@/lib/registry";

const DOC_TYPES = [
  { value: "prescription", label: "Previous Prescription", icon: "💊" },
  { value: "lab_report", label: "Lab / Blood Test Report", icon: "🧪" },
  { value: "discharge_summary", label: "Hospital Discharge Summary", icon: "🏥" },
];

const PLACEHOLDER_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function fileToCompressedPayload(file, maxDimension = 1200, quality = 0.8) {
  return new Promise((resolve) => {
    if (!file) {
      return resolve({ base64: PLACEHOLDER_BASE64, mimeType: "image/png", fileName: "demo-sample.png" });
    }
    const inferredMime =
      file.type ||
      (file.name?.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result || "";
      const rawBase64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      if (!inferredMime.startsWith("image/")) {
        return resolve({ base64: rawBase64, mimeType: inferredMime, fileName: file.name || "document.pdf" });
      }
      const img = new Image();
      img.onload = () => {
        try {
          let width = img.width, height = img.height;
          if (width > maxDimension || height > maxDimension) {
            if (width > height) { height = Math.round((height * maxDimension) / width); width = maxDimension; }
            else { width = Math.round((width * maxDimension) / height); height = maxDimension; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width; canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", quality).split(",")[1];
          resolve({
            base64: compressedBase64 || rawBase64,
            mimeType: compressedBase64 ? "image/jpeg" : inferredMime,
            fileName: file.name || "prescription.jpg",
          });
        } catch (_) {
          resolve({ base64: rawBase64, mimeType: inferredMime, fileName: file.name || "prescription.jpg" });
        }
      };
      img.onerror = () => resolve({ base64: rawBase64, mimeType: inferredMime, fileName: file.name || "prescription.jpg" });
      img.src = dataUrl;
    };
    reader.onerror = () => resolve({ base64: PLACEHOLDER_BASE64, mimeType: "image/png", fileName: file?.name || "document" });
    reader.readAsDataURL(file);
  });
}

export default function DocumentsPage() {
  const router = useRouter();
  const fileInputRef = useRef(null);
  const [sessionId, setSessionId] = useState(null);
  const [patientName, setPatientName] = useState("");
  const [documentType, setDocumentType] = useState("prescription");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [uploaded, setUploaded] = useState([]);

  useEffect(() => {
    const active = loadActiveSession();
    if (!active?.sessionId) { router.push("/kiosk/identify"); return; }
    setSessionId(active.sessionId);
    const pName = active?.name || active?.patient?.name || "";
    if (pName) setPatientName(pName);
  }, [router]);

  function handleFileChange(selectedFile) {
    setFile(selectedFile || null);
    if (selectedFile?.type?.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(selectedFile));
    } else {
      setPreviewUrl(null);
    }
  }

  async function handleUpload(useDemoFile = false) {
    setError(null);
    setUploading(true);
    try {
      const payload =
        useDemoFile || !file
          ? { base64: PLACEHOLDER_BASE64, mimeType: "image/png", fileName: "demo-sample.png" }
          : await fileToCompressedPayload(file);
      const res = await uploadDocument(
        sessionId,
        documentType,
        payload.base64,
        patientName,
        payload.mimeType,
        payload.fileName
      );
      const doc = res?.document || {};
      setUploaded((prev) => [
        ...prev,
        {
          documentType,
          docId: doc.document_id,
          doctor: doc.doctor_name,
          specialty: doc.doctor_specialty,
          clinic: doc.clinic_or_hospital,
          date: doc.document_date,
          shortDescription: doc.short_description,
          medicationsCount: doc.extracted_medications?.length || 0,
          medications: doc.extracted_medications || [],
          diagnoses: doc.extracted_diagnoses || [],
          investigations: doc.extracted_investigations || [],
          advice: doc.advice,
          preview: previewUrl,
          fileDataUrl: doc.file_data_url || previewUrl || null,
          mimeType: doc.mime_type || payload.mimeType,
          fileName: doc.file_name || payload.fileName,
        },
      ]);
      setFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function handleContinue() {
    const compactDocs = uploaded.map(({ preview, fileDataUrl, ...rest }) => ({
      ...rest,
      fileDataUrl: fileDataUrl && fileDataUrl.length < 350000 ? fileDataUrl : undefined,
    }));
    try {
      upsertQueueEntry(sessionId, {
        status: "documents_uploaded",
        documentCount: uploaded.length,
        documents: compactDocs,
      });
    } catch (_) {
      upsertQueueEntry(sessionId, {
        status: "documents_uploaded",
        documentCount: uploaded.length,
      });
    }
    router.push("/kiosk/review");
  }

  return (
    <div>
      {/* Page Header */}
      <div style={{ marginBottom: 26 }}>
        <span className="tag" style={{ marginBottom: 8 }}>Step 5 of 6 — Documents</span>
        <h1 style={{ fontSize: 28, marginTop: 6, marginBottom: 6, color: "var(--navy)" }}>
          Upload Previous Medical Documents
        </h1>
        <p style={{ color: "var(--slate)", fontSize: 15, lineHeight: 1.5, margin: 0 }}>
          Previous prescriptions or lab reports help your doctor see the full clinical picture. Our Gemini AI will automatically extract medications, diagnoses, and doctor details.
        </p>
      </div>

      {/* Upload Card */}
      <div className="card" style={{ marginBottom: 22, borderRadius: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
          <span style={{ fontSize: "22px" }}>📄</span>
          <h3 style={{ fontSize: 17, margin: 0, color: "var(--navy)" }}>Add a Medical Document</h3>
        </div>

        {/* Document Type Selection */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 10 }}>
            Document Type
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
            {DOC_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setDocumentType(t.value)}
                style={{
                  padding: "12px 14px",
                  borderRadius: "10px",
                  border: documentType === t.value ? "2px solid var(--teal)" : "1.5px solid var(--line)",
                  background: documentType === t.value ? "var(--teal-tint)" : "var(--surface)",
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.15s ease",
                }}
              >
                <div style={{ fontSize: "20px", marginBottom: 4 }}>{t.icon}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)" }}>{t.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* File Upload Drop Zone */}
        <div
          style={{
            border: "2px dashed var(--line)",
            borderRadius: "12px",
            padding: "28px 20px",
            textAlign: "center",
            marginBottom: 16,
            background: "var(--paper)",
            cursor: "pointer",
            transition: "border-color 0.15s ease",
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          {previewUrl ? (
            <div>
              <p style={{ fontSize: 13, color: "var(--slate)", marginBottom: 10, fontWeight: 500 }}>
                📎 Selected document preview:
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Document preview"
                style={{ maxHeight: 200, maxWidth: "100%", borderRadius: 8, objectFit: "contain", boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}
              />
              <p style={{ fontSize: 12, color: "var(--teal)", marginTop: 8 }}>
                ✓ {file?.name} — click to change
              </p>
            </div>
          ) : (
            <>
              <div style={{ fontSize: "36px", marginBottom: 10 }}>📷</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "var(--navy)", marginBottom: 4 }}>
                Tap to take photo or upload file
              </div>
              <div style={{ fontSize: 13, color: "var(--slate)" }}>
                JPG, PNG, PDF supported · Max 10MB
              </div>
            </>
          )}
          <input
            ref={fileInputRef}
            id="file"
            type="file"
            accept="image/*,.pdf,application/pdf"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            style={{ display: "none" }}
          />
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            className="btn btn-primary"
            disabled={uploading || !file}
            onClick={() => handleUpload(false)}
            style={{ flex: 1 }}
          >
            {uploading ? (
              <span>🔍 Analyzing with Gemini AI…</span>
            ) : (
              <span>⬆️ Upload & Analyze Document</span>
            )}
          </button>
          <button
            className="btn btn-secondary btn-sm"
            disabled={uploading}
            onClick={() => handleUpload(true)}
            style={{ whiteSpace: "nowrap" }}
          >
            Use Demo Sample
          </button>
        </div>

        {error && (
          <div className="banner banner-red" style={{ marginTop: 16 }}>
            <span>⚠️ {error}</span>
          </div>
        )}
      </div>

      {/* Uploaded Documents List */}
      {uploaded.length > 0 && (
        <div
          className="card"
          style={{ marginBottom: 22, border: "1.5px solid var(--ayush-border)", background: "#f0fdf4", borderRadius: "14px" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <span style={{ fontSize: "22px" }}>✅</span>
            <h3 style={{ fontSize: 16, color: "#065f46", margin: 0 }}>
              Analyzed Documents — Ready for Doctor Review ({uploaded.length})
            </h3>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {uploaded.map((u, i) => (
              <div
                key={i}
                style={{
                  background: "#ffffff",
                  padding: 16,
                  borderRadius: 10,
                  border: "1px solid #d1fae5",
                  fontSize: 13.5,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, color: "#065f46", fontSize: 15 }}>
                    {DOC_TYPES.find((t) => t.value === u.documentType)?.icon} {DOC_TYPES.find((t) => t.value === u.documentType)?.label || u.documentType}
                  </span>
                  {u.date && <span style={{ fontSize: 12, color: "var(--slate)" }}>📅 {u.date}</span>}
                </div>

                {u.doctor && (
                  <p style={{ margin: "0 0 8px", color: "var(--navy)", fontWeight: 600 }}>
                    👨‍⚕️ {u.doctor}{u.specialty ? ` (${u.specialty})` : ""}{u.clinic ? ` · ${u.clinic}` : ""}
                  </p>
                )}

                {u.shortDescription && (
                  <div style={{ background: "#ecfdf5", padding: "8px 12px", borderRadius: 8, color: "#065f46", fontSize: 13, lineHeight: 1.45, marginBottom: 10 }}>
                    🧠 <strong>AI Synopsis:</strong> {u.shortDescription}
                  </div>
                )}

                {u.fileDataUrl && (
                  <div style={{ marginBottom: 10, padding: "8px 10px", background: "#f8fafc", borderRadius: 8, border: "1px solid #cbd5e1" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      📎 Attached for Doctor ({u.fileName || "Uploaded Document"})
                    </div>
                    {u.mimeType === "application/pdf" || u.fileDataUrl.startsWith("data:application/pdf") ? (
                      <div style={{ fontSize: 12.5, color: "#1d4ed8", fontWeight: 600 }}>
                        📄 PDF Document attached and linked to doctor dashboard
                      </div>
                    ) : (
                      <img
                        src={u.fileDataUrl}
                        alt={u.fileName || "Uploaded prescription"}
                        style={{ maxWidth: "100%", maxHeight: 160, borderRadius: 6, border: "1px solid #e2e8f0" }}
                      />
                    )}
                  </div>
                )}

                {u.diagnoses?.length > 0 && (
                  <div style={{ marginBottom: 8, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: "#92400e", fontWeight: 700 }}>🩺 Diagnoses:</span>
                    {u.diagnoses.map((dx, di) => (
                      <span key={di} style={{ fontSize: 12, background: "#fef3c7", color: "#92400e", padding: "2px 8px", borderRadius: 6, border: "1px solid #fde68a" }}>
                        {dx}
                      </span>
                    ))}
                  </div>
                )}

                {u.medications?.length > 0 && (
                  <div style={{ background: "#f8fafc", padding: "8px 12px", borderRadius: 8, border: "1px solid #e2e8f0" }}>
                    <div style={{ fontSize: 12, color: "#0369a1", fontWeight: 700, marginBottom: 6 }}>
                      💊 Extracted Medications ({u.medications.length}):
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "#334155" }}>
                      {u.medications.map((m, mi) => (
                        <li key={mi}>
                          <strong>{m.name}</strong>{m.dosage ? ` — ${m.dosage}` : ""}{m.frequency ? ` (${m.frequency})` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Continue / Skip Button */}
      <button
        id="continue-documents-btn"
        className="btn btn-primary"
        style={{ width: "100%", padding: "15px", fontSize: "15.5px", fontWeight: 700 }}
        onClick={handleContinue}
      >
        {uploaded.length > 0 ? "Continue to Review & Submit ➔" : "Skip — No Documents to Upload"}
      </button>
    </div>
  );
}
