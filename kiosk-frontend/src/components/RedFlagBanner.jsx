"use client";

export default function RedFlagBanner({ flags, tone = "red" }) {
  if (!flags || flags.length === 0) return null;

  const isRed = tone === "red";

  return (
    <div
      role="alert"
      style={{
        borderRadius: "12px",
        padding: "14px 18px",
        display: "flex",
        gap: 14,
        alignItems: "flex-start",
        background: isRed ? "#fff0f0" : "#fffbeb",
        border: `2px solid ${isRed ? "#f87171" : "#fbbf24"}`,
        marginBottom: 16,
        boxShadow: isRed ? "0 4px 12px rgba(220, 38, 38, 0.15)" : "0 4px 12px rgba(251, 191, 36, 0.15)",
        animation: isRed ? "pulse-danger 2.5s infinite ease-in-out" : "none",
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          background: isRed ? "#fee2e2" : "#fef3c7",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "18px",
          flexShrink: 0,
        }}
      >
        {isRed ? "🚨" : "⚠️"}
      </div>

      <div style={{ flex: 1 }}>
        <div
          style={{
            fontWeight: 800,
            fontSize: "14.5px",
            color: isRed ? "#991b1b" : "#92400e",
            marginBottom: 6,
            textTransform: "uppercase",
            letterSpacing: "0.03em",
          }}
        >
          {isRed
            ? `⚠ ${flags.length === 1 ? "Emergency Red Flag Detected" : `${flags.length} Emergency Red Flags Detected`}`
            : `⚠ ${flags.length === 1 ? "Clinical Alert" : `${flags.length} Clinical Alerts`}`}
        </div>

        <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
          {flags.map((f, i) => (
            <li
              key={i}
              style={{
                fontSize: "13.5px",
                lineHeight: 1.45,
                color: isRed ? "#7f1d1d" : "#78350f",
                fontWeight: 500,
              }}
            >
              {typeof f === "string" ? f : f.label || f.type || JSON.stringify(f)}
            </li>
          ))}
        </ul>

        {isRed && (
          <div
            style={{
              marginTop: 10,
              background: "#dc2626",
              color: "#ffffff",
              padding: "6px 12px",
              borderRadius: 6,
              fontSize: "12px",
              fontWeight: 700,
              display: "inline-block",
            }}
          >
            🚨 TRIAGE STAFF ALERTED — Proceed to Emergency Counter 1 if symptoms are severe
          </div>
        )}
      </div>
    </div>
  );
}
