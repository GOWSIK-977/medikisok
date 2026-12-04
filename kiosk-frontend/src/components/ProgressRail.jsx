"use client";

const STEPS = [
  { label: "Welcome", icon: "👋" },
  { label: "Identify", icon: "🪪" },
  { label: "Consent", icon: "✍️" },
  { label: "Interview", icon: "🎙️" },
  { label: "Documents", icon: "📄" },
  { label: "Review", icon: "📋" },
];

export default function ProgressRail({ step }) {
  return (
    <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--line)", background: "var(--surface)", boxShadow: "0 2px 8px rgba(0,0,0,0.03)" }}>
      <div style={{ display: "flex", alignItems: "center", maxWidth: 860, margin: "0 auto", overflowX: "auto", paddingBottom: "4px" }}>
        {STEPS.map((item, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <div key={item.label} style={{ display: "flex", alignItems: "center", flex: i < STEPS.length - 1 ? 1 : "0 0 auto", minWidth: 70 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                <div
                  style={{
                    width: active ? 30 : 26,
                    height: active ? 30 : 26,
                    borderRadius: "50%",
                    background: done ? "var(--teal)" : active ? "var(--navy)" : "var(--line)",
                    color: done || active ? "#ffffff" : "var(--slate-soft)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: active ? 13 : 12,
                    fontWeight: 700,
                    boxShadow: active ? "0 0 0 4px var(--teal-tint)" : "none",
                    transition: "all 0.2s ease",
                  }}
                >
                  {done ? "✓" : i + 1}
                </div>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: active ? 700 : 500,
                    color: active ? "var(--navy)" : done ? "var(--teal)" : "var(--slate-light)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  style={{
                    flex: 1,
                    height: 2.5,
                    margin: "0 6px 18px",
                    background: i < step ? "var(--teal)" : "var(--line)",
                    transition: "background 0.2s ease",
                    minWidth: 16,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
