"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startSession, validateAbha } from "@/lib/api";
import { loadActiveSession, saveActiveSession, upsertQueueEntry } from "@/lib/registry";

export default function IdentifyPage() {
  const router = useRouter();

  const [hasAbhaOption, setHasAbhaOption] = useState(null);
  const [abhaInput, setAbhaInput] = useState("");
  const [validatingAbha, setValidatingAbha] = useState(false);
  const [abhaSuccessMessage, setAbhaSuccessMessage] = useState(null);
  const [abhaErrorMessage, setAbhaErrorMessage] = useState(null);
  const [validatedProfile, setValidatedProfile] = useState(null);
  const [willingToCreate, setWillingToCreate] = useState(null);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("male");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleVerifyAbha() {
    setAbhaErrorMessage(null);
    setAbhaSuccessMessage(null);
    setValidatedProfile(null);
    if (!abhaInput.trim()) {
      setAbhaErrorMessage("Please enter your ABHA Number or ABHA Address.");
      return;
    }
    setValidatingAbha(true);
    try {
      const res = await validateAbha(abhaInput.trim());
      if (res.valid) {
        setAbhaSuccessMessage(res.message || "Valid Original Card Checked");
        setValidatedProfile(res.profile || { abhaAddress: abhaInput.trim() });
        if (res.profile?.name) setName(res.profile.name);
        if (res.profile?.age) setAge(String(res.profile.age));
        if (res.profile?.gender) setGender(res.profile.gender);
      } else {
        setAbhaErrorMessage(res.message || "Invalid ABHA ID. Card details not found.");
      }
    } catch (err) {
      setAbhaErrorMessage(err.message || "Invalid ABHA ID or Card details not found.");
    } finally {
      setValidatingAbha(false);
    }
  }

  function handleCreateAbhaRedirect() {
    window.open("https://abha.abdm.gov.in/abha/v3", "_blank");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (!hasAbhaOption) { setError("Please select whether you have an ABHA ID."); return; }
    if (hasAbhaOption === "yes" && !validatedProfile) { setError("Please verify your ABHA ID before continuing."); return; }
    if (hasAbhaOption === "no" && willingToCreate === null) { setError("Please indicate if you are willing to create an ABHA ID."); return; }
    if (!name.trim() || !age) { setError("Please enter the patient's name and age."); return; }

    setLoading(true);
    try {
      const active = loadActiveSession();
      const finalAbhaId =
        hasAbhaOption === "yes"
          ? validatedProfile?.abhaAddress || validatedProfile?.abhaNumber || abhaInput.trim()
          : willingToCreate === "yes" ? "PENDING_CREATION" : "NOT_REGISTERED";
      const department = active?.department || "GENERAL_MEDICINE";
      const { sessionId, ...first } = await startSession({
        name: name.trim(), age: Number(age), gender,
        language: active?.language || "en", department,
      });
      saveActiveSession({
        sessionId, name: name.trim(), age: Number(age), gender, department,
        abhaId: finalAbhaId, firstQuestion: first.question || first.nextQuestion || first,
        redFlags: [], sessionComplete: false,
      });
      upsertQueueEntry(sessionId, {
        name: name.trim(), age: Number(age), gender, department,
        language: active?.language || "en", abhaId: finalAbhaId,
        status: "in_progress", redFlags: [],
      });
      router.push("/kiosk/consent");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Page Header */}
      <div style={{ marginBottom: 26 }}>
        <span className="tag" style={{ marginBottom: 8 }}>Step 2 of 6 — Patient Identity</span>
        <h1 style={{ fontSize: 28, marginTop: 6, marginBottom: 6, color: "var(--navy)" }}>
          Patient Identification
        </h1>
        <p style={{ color: "var(--slate)", fontSize: 15, margin: 0, lineHeight: 1.5 }}>
          Use your Ayushman Bharat Health Account (ABHA) to pre-fill your details, or proceed as a guest patient.
        </p>
      </div>

      {/* ABHA Question — Yes / No Toggle */}
      <div className="card" style={{ marginBottom: 20, borderRadius: "14px" }}>
        <div style={{ fontWeight: 700, fontSize: 15.5, color: "var(--navy)", marginBottom: 14 }}>
          Do you have an ABHA ID (Ayushman Bharat Health Account)?
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <button
            type="button"
            id="abha-yes-btn"
            onClick={() => { setHasAbhaOption("yes"); setWillingToCreate(null); setError(null); }}
            style={{
              padding: "14px 18px",
              borderRadius: "12px",
              border: hasAbhaOption === "yes" ? "2px solid var(--teal)" : "1.5px solid var(--line)",
              background: hasAbhaOption === "yes" ? "var(--teal)" : "var(--surface)",
              color: hasAbhaOption === "yes" ? "#ffffff" : "var(--ink)",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: 15,
              display: "flex",
              alignItems: "center",
              gap: 8,
              justifyContent: "center",
              transition: "all 0.15s ease",
            }}
          >
            <span>✓</span> Yes, I have ABHA ID
          </button>
          <button
            type="button"
            id="abha-no-btn"
            onClick={() => { setHasAbhaOption("no"); setAbhaSuccessMessage(null); setAbhaErrorMessage(null); setValidatedProfile(null); setError(null); }}
            style={{
              padding: "14px 18px",
              borderRadius: "12px",
              border: hasAbhaOption === "no" ? "2px solid var(--teal)" : "1.5px solid var(--line)",
              background: hasAbhaOption === "no" ? "var(--teal)" : "var(--surface)",
              color: hasAbhaOption === "no" ? "#ffffff" : "var(--ink)",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: 15,
              display: "flex",
              alignItems: "center",
              gap: 8,
              justifyContent: "center",
              transition: "all 0.15s ease",
            }}
          >
            <span>✕</span> No ABHA ID
          </button>
        </div>
        <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--slate-soft)", textAlign: "center" }}>
          ABHA links your health record across 500+ government & private hospitals. <a href="https://abha.abdm.gov.in" target="_blank" rel="noreferrer" style={{ color: "var(--teal)", fontWeight: 600 }}>Learn more ↗</a>
        </div>
      </div>

      {/* ABHA Verification Panel */}
      {hasAbhaOption === "yes" && (
        <div className="card" style={{ marginBottom: 20, background: "var(--teal-tint)", border: "1.5px solid var(--teal-border)", borderRadius: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <span className="tag">ABHA Verification</span>
            <span style={{ fontSize: "12.5px", color: "var(--slate)" }}>Secure connection via ABDM Sandbox</span>
          </div>

          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="abhaInput" style={{ color: "var(--navy)" }}>
              ABHA Number (14-digit) or ABHA Address
            </label>
            <div style={{ display: "flex", gap: 10 }}>
              <input
                id="abhaInput"
                value={abhaInput}
                onChange={(e) => { setAbhaInput(e.target.value); setAbhaSuccessMessage(null); setAbhaErrorMessage(null); setValidatedProfile(null); }}
                placeholder="e.g. 91-7867-6724-4217 or name@abdm"
                style={{ flex: 1, background: "#ffffff" }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleVerifyAbha}
                disabled={validatingAbha}
                style={{ whiteSpace: "nowrap" }}
              >
                {validatingAbha ? "Verifying…" : "Verify ABHA →"}
              </button>
            </div>
          </div>

          {abhaSuccessMessage && (
            <div className="banner banner-green" style={{ marginTop: 12 }}>
              <div>
                <strong>✓ {abhaSuccessMessage}</strong>
                {validatedProfile && (
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    ABHA No: <code>{validatedProfile.abhaNumber}</code> · Address: <code>{validatedProfile.abhaAddress}</code>
                  </div>
                )}
              </div>
            </div>
          )}

          {abhaErrorMessage && (
            <div className="banner banner-red" style={{ marginTop: 12 }}>
              <span>✖ {abhaErrorMessage}</span>
            </div>
          )}
        </div>
      )}

      {/* ABHA Creation Panel */}
      {hasAbhaOption === "no" && (
        <div className="card" style={{ marginBottom: 20, background: "#fffbeb", border: "1.5px solid #fde68a", borderRadius: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <span className="tag" style={{ background: "#fef3c7", color: "#92400e", borderColor: "#fde68a" }}>ABHA Registration</span>
          </div>
          <div style={{ fontWeight: 700, fontSize: 15, color: "var(--navy)", marginBottom: 12 }}>
            Would you like to create a free ABHA Health ID today?
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
            <button
              type="button"
              onClick={() => { setWillingToCreate("yes"); handleCreateAbhaRedirect(); }}
              style={{
                flex: 1, padding: "12px 18px", borderRadius: "10px",
                border: willingToCreate === "yes" ? "2px solid var(--teal)" : "1.5px solid var(--line)",
                background: willingToCreate === "yes" ? "var(--teal)" : "#ffffff",
                color: willingToCreate === "yes" ? "#ffffff" : "var(--ink)",
                cursor: "pointer", fontWeight: 700, fontSize: 14, transition: "all 0.15s",
              }}
            >
              🆔 Yes, Create ABHA ID (Official Portal)
            </button>
            <button
              type="button"
              onClick={() => setWillingToCreate("no")}
              style={{
                flex: 1, padding: "12px 18px", borderRadius: "10px",
                border: willingToCreate === "no" ? "2px solid var(--slate)" : "1.5px solid var(--line)",
                background: willingToCreate === "no" ? "var(--surface-alt)" : "#ffffff",
                color: "var(--ink)", cursor: "pointer", fontWeight: 700, fontSize: 14, transition: "all 0.15s",
              }}
            >
              Continue Without ABHA ID
            </button>
          </div>
          {willingToCreate === "yes" && (
            <div className="banner banner-amber">
              ℹ️ Redirected to official portal (abha.abdm.gov.in). After creating your ABHA ID, return here and fill in your details below.
            </div>
          )}
          {willingToCreate === "no" && (
            <div className="banner banner-green">
              ✓ Continuing as guest patient intake — no ABHA ID required.
            </div>
          )}
        </div>
      )}

      {/* Patient Demographics Form */}
      <div className="card" style={{ borderRadius: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
          <span style={{ fontSize: "20px" }}>👤</span>
          <h3 style={{ fontSize: 17, color: "var(--navy)", margin: 0 }}>Patient Details</h3>
          {validatedProfile && (
            <span className="tag" style={{ marginLeft: "auto", background: "#dcfce7", color: "#166534", borderColor: "#86efac" }}>
              Auto-filled from ABHA
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              autoComplete="name"
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div className="field">
              <label htmlFor="age">Age (Years)</label>
              <input
                id="age"
                type="number"
                min="0"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 35"
              />
            </div>
            <div className="field">
              <label htmlFor="gender">Biological Sex</label>
              <select id="gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other / Prefer not to say</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="banner banner-red" style={{ marginBottom: 16 }}>
              <span>⚠️ {error}</span>
            </div>
          )}

          <button
            id="submit-identify-btn"
            className="btn btn-primary"
            style={{ width: "100%", padding: "15px", fontSize: "15.5px", fontWeight: 700 }}
            disabled={loading}
          >
            {loading ? "Registering & Starting Session…" : "Continue to Consent ➔"}
          </button>
        </form>
      </div>
    </div>
  );
}
