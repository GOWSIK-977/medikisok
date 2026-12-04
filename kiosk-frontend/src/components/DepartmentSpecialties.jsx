"use client";

import { useState } from "react";
import Link from "next/link";
import { clearActiveSession, saveActiveSession } from "@/lib/registry";

const DEPARTMENTS = [
  {
    code: "GENERAL_MEDICINE",
    category: "general",
    name: "General Medicine OPD",
    tag: "Standard OPD",
    iconType: "general",
    timing: "8:00 AM – 4:00 PM",
    doctors: "Dr. A. Sharma, MD · Dr. P. Iyer, MBBS",
    desc: "Intake for acute fevers, respiratory symptoms, gastrointestinal distress, cardiometabolic conditions, and routine clinical screenings.",
    cabins: "Rooms 101–108",
    color: "#0e7c7b",
    light: "#14b8a6",
    glow: "rgba(20, 184, 166, 0.45)",
    tint: "#e6f6f5",
    border: "#bce5e3",
    queueTime: "3 mins avg",
    queueCount: "18 Patients Seen Today",
    badgeBg: "rgba(14, 124, 123, 0.12)",
  },
  {
    code: "AYUSH",
    category: "ayush",
    name: "AYUSH & Ayurveda OPD",
    tag: "AIIA Specialty",
    iconType: "ayush",
    timing: "8:30 AM – 4:00 PM",
    doctors: "Vaidya R. K. Varma, BAMS, MD (Ayu) · Dr. S. Nair",
    desc: "Holistic intake with Dashavidha Pariksha (10-fold examination), Prakriti assessment, Agni pariksha, and Koshtha evaluation.",
    cabins: "Rooms 201–206",
    color: "#15803d",
    light: "#10b981",
    glow: "rgba(16, 185, 129, 0.45)",
    tint: "#f0fdf4",
    border: "#bbf7d0",
    queueTime: "4 mins avg",
    queueCount: "Dashavidha Pariksha Live",
    badgeBg: "rgba(21, 128, 61, 0.12)",
  },
  {
    code: "CARDIOLOGY",
    category: "specialty",
    name: "Cardiology & Chest Clinic",
    tag: "Chest & Cardio",
    iconType: "cardio",
    timing: "9:00 AM – 3:00 PM",
    doctors: "Dr. V. Menon, DM (Cardio)",
    desc: "Hypertension monitoring, post-CABG follow-ups, ECG triage, and chest discomfort evaluation with immediate red-flag escalation.",
    cabins: "Cabin 302",
    color: "#1d4ed8",
    light: "#3b82f6",
    glow: "rgba(59, 130, 246, 0.45)",
    tint: "#eff6ff",
    border: "#bfdbfe",
    queueTime: "Instant ECG",
    queueCount: "Red-Flag Protocol Active",
    badgeBg: "rgba(29, 78, 216, 0.12)",
  },
  {
    code: "PEDIATRICS",
    category: "specialty",
    name: "Pediatrics & Child Care",
    tag: "Child Wellness",
    iconType: "pediatrics",
    timing: "8:00 AM – 2:00 PM",
    doctors: "Dr. M. Gupta, MD (Pediatrics)",
    desc: "Pediatric health intake, seasonal infections, growth assessments, and immunization status record syncing with parent ABHA.",
    cabins: "Cabin 112",
    color: "#0891b2",
    light: "#06b6d4",
    glow: "rgba(6, 182, 212, 0.45)",
    tint: "#ecfeff",
    border: "#a5f3fc",
    queueTime: "No Wait",
    queueCount: "Immunization Sync Ready",
    badgeBg: "rgba(8, 145, 178, 0.12)",
  },
  {
    code: "ORTHOPEDICS",
    category: "specialty",
    name: "Orthopedics & Joint Clinic",
    tag: "Musculoskeletal",
    iconType: "ortho",
    timing: "9:00 AM – 3:30 PM",
    doctors: "Dr. S. K. Roy, MS (Ortho)",
    desc: "Osteoarthritis, joint pain, spinal stiffness, sports injury intake, and physiotherapy rehabilitation guidance.",
    cabins: "Cabin 210",
    color: "#d97706",
    light: "#f59e0b",
    glow: "rgba(245, 158, 11, 0.45)",
    tint: "#fffbeb",
    border: "#fde68a",
    queueTime: "6 mins avg",
    queueCount: "Digital X-Ray Bay Ready",
    badgeBg: "rgba(217, 119, 6, 0.12)",
  },
  {
    code: "NEUROLOGY",
    category: "specialty",
    name: "Neurology & Mind Health",
    tag: "Mind & Neuro",
    iconType: "neuro",
    timing: "10:00 AM – 3:00 PM",
    doctors: "Dr. N. Chandran, DM (Neuro)",
    desc: "Migraine assessment, chronic headache screening, neuropathy evaluation, and stress-related neurological intake.",
    cabins: "Cabin 305",
    color: "#7c3aed",
    light: "#8b5cf6",
    glow: "rgba(139, 92, 246, 0.45)",
    tint: "#f5f3ff",
    border: "#ddd6fe",
    queueTime: "5 mins avg",
    queueCount: "Clinical Cognitive Triage",
    badgeBg: "rgba(124, 58, 237, 0.12)",
  },
];

export default function DepartmentSpecialties() {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [hoveredDept, setHoveredDept] = useState(null);
  const [mousePositions, setMousePositions] = useState({});

  const filtered = DEPARTMENTS.filter(
    (d) => selectedCategory === "all" || d.category === selectedCategory
  );

  function handleMouseMove(e, code) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePositions((prev) => ({ ...prev, [code]: { x, y } }));
  }

  function renderDeptIcon(type, color, lightColor) {
    if (type === "general") {
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <rect x="4" y="6" width="24" height="22" rx="4" fill="#0f172a" stroke={lightColor} strokeWidth="1.8" />
          <path d="M16 11V21M11 16H21" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="8" cy="10" r="1.5" fill={lightColor} />
          <circle cx="24" cy="10" r="1.5" fill={lightColor} />
        </svg>
      );
    }
    if (type === "ayush") {
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <path d="M16 4C10 4 6 10 6 17C6 24 16 28 16 28C16 28 26 24 26 17C26 10 22 4 16 4Z" fill="#062e1a" stroke={lightColor} strokeWidth="1.8" />
          <path d="M16 8V24" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 13C13 11 10 13 9 15" stroke={lightColor} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16 17C19 15 22 17 23 19" stroke={lightColor} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    }
    if (type === "cardio") {
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <path d="M16 27S5 19 5 11A6 6 0 0 1 16 7.5 6 6 0 0 1 27 11C27 19 16 27 16 27Z" fill="#0d1f3d" stroke={lightColor} strokeWidth="1.8" />
          <path d="M9 14H13L15 10L17 18L19 13L21 15H24" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    }
    if (type === "pediatrics") {
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="14" r="9" fill="#082b3a" stroke={lightColor} strokeWidth="1.8" />
          <path d="M8 28C8 23 12 21 16 21C20 21 24 23 24 28" stroke={lightColor} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="13" cy="13" r="1.5" fill="#ffffff" />
          <circle cx="19" cy="13" r="1.5" fill="#ffffff" />
          <path d="M13 17C14 18 18 18 19 17" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    }
    if (type === "ortho") {
      return (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <path d="M8 8C9.5 8 10.5 9 10.5 10.5C10.5 11.5 11 13 12 14L20 22C21 23 22.5 23.5 23.5 23.5C25 23.5 26 24.5 26 26C26 27.5 25 28.5 23.5 28.5C22 28.5 21 27.5 20.5 26.5L12.5 18.5C11.5 17.5 10 17 8.5 17C7 17 6 16 6 14.5C6 13 7 12 8.5 12" stroke={lightColor} strokeWidth="2" strokeLinecap="round" />
          <circle cx="16" cy="16" r="3" fill="#2d1d05" stroke={lightColor} strokeWidth="1.5" />
        </svg>
      );
    }
    // neuro
    return (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
        <path d="M16 6C11 6 7 10 7 16C7 20 9 22 11 24L12 27H20L21 24C23 22 25 20 25 16C25 10 21 6 16 6Z" fill="#1f103b" stroke={lightColor} strokeWidth="1.8" />
        <circle cx="13" cy="13" r="2" fill={lightColor} />
        <circle cx="19" cy="13" r="2" fill={lightColor} />
        <line x1="13" y1="13" x2="19" y2="13" stroke="#ffffff" strokeWidth="1.5" />
        <line x1="16" y1="13" x2="16" y2="20" stroke="#ffffff" strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <div style={{ position: "relative" }}>
      {/* Category Filter Pills with Lighting */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 36,
        }}
      >
        {[
          { id: "all", label: "All OPD Specialties (6)", icon: "🏥" },
          { id: "general", label: "Modern Medicine", icon: "🩺" },
          { id: "ayush", label: "AYUSH & Pariksha", icon: "🌿" },
          { id: "specialty", label: "Super Specialties", icon: "⚡" },
        ].map((tab) => {
          const isActive = selectedCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 18px",
                borderRadius: "999px",
                fontSize: "13.5px",
                fontWeight: 700,
                cursor: "pointer",
                background: isActive
                  ? "linear-gradient(135deg, var(--navy) 0%, #1e3a63 100%)"
                  : "#ffffff",
                color: isActive ? "#ffffff" : "var(--navy)",
                border: isActive
                  ? "1.5px solid var(--teal)"
                  : "1.5px solid var(--line)",
                boxShadow: isActive
                  ? "0 8px 20px rgba(14, 124, 123, 0.25), 0 0 16px rgba(20, 184, 166, 0.3)"
                  : "0 2px 6px rgba(15, 23, 42, 0.04)",
                transform: isActive ? "translateY(-1px) scale(1.02)" : "none",
                transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
              {isActive && (
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#2dd4bf",
                    boxShadow: "0 0 6px #2dd4bf",
                    display: "inline-block",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Reactive Department Cards Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))",
          gap: 26,
        }}
      >
        {filtered.map((dept) => {
          const isHover = hoveredDept === dept.code;
          const pos = mousePositions[dept.code] || { x: 50, y: 50 };

          return (
            <div
              key={dept.code}
              onMouseEnter={() => setHoveredDept(dept.code)}
              onMouseLeave={() => setHoveredDept(null)}
              onMouseMove={(e) => handleMouseMove(e, dept.code)}
              className="dept-reactive-card"
              style={{
                position: "relative",
                background: isHover
                  ? "linear-gradient(180deg, #ffffff 0%, #fafcfc 100%)"
                  : "#ffffff",
                border: isHover
                  ? `2px solid ${dept.light}`
                  : `1.5px solid ${dept.border}`,
                borderRadius: "20px",
                padding: "26px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: isHover
                  ? `0 18px 40px rgba(15, 23, 42, 0.1), 0 0 28px ${dept.glow}`
                  : "0 4px 14px rgba(15, 23, 42, 0.05)",
                transform: isHover ? "translateY(-6px)" : "none",
                transition: "all 0.32s cubic-bezier(0.16, 1, 0.3, 1)",
                overflow: "hidden",
                cursor: "pointer",
              }}
            >
              {/* Dynamic Specular Light Flare (Follows Mouse Cursor on Hover) */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `radial-gradient(circle 260px at ${pos.x}% ${pos.y}%, ${dept.glow}, transparent 70%)`,
                  opacity: isHover ? 0.65 : 0,
                  pointerEvents: "none",
                  transition: "opacity 0.25s ease",
                  zIndex: 0,
                }}
              />

              {/* Top Animated Theme Light Beam */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: isHover ? 5 : 3,
                  background: isHover
                    ? `linear-gradient(90deg, transparent, ${dept.light}, #ffffff, ${dept.light}, transparent)`
                    : dept.light,
                  boxShadow: isHover
                    ? `0 0 16px ${dept.light}, 0 0 24px ${dept.light}`
                    : "none",
                  transition: "all 0.3s ease",
                  zIndex: 2,
                }}
              />

              {/* Shimmer Light Flare Sweep on Hover */}
              <div
                style={{
                  position: "absolute",
                  top: -50,
                  left: isHover ? "160%" : "-80%",
                  width: "35%",
                  height: "220%",
                  background:
                    "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.6), transparent)",
                  transform: "rotate(25deg)",
                  transition: "left 0.75s ease",
                  pointerEvents: "none",
                  zIndex: 1,
                }}
              />

              {/* Card Body */}
              <div style={{ position: "relative", zIndex: 2 }}>
                {/* Header: Illuminated Icon Pod + Status Badge */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 18,
                  }}
                >
                  {/* Glowing Dimensional Icon Pod */}
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 16,
                      background: isHover
                        ? `linear-gradient(135deg, #091a2e 0%, #061120 100%)`
                        : "linear-gradient(135deg, #0f1e33 0%, #091524 100%)",
                      border: isHover
                        ? `1.5px solid ${dept.light}`
                        : "1px solid rgba(255,255,255,0.15)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: isHover
                        ? `0 0 20px ${dept.glow}, 0 4px 12px rgba(0,0,0,0.2)`
                        : "0 4px 10px rgba(0,0,0,0.15)",
                      transform: isHover ? "scale(1.08)" : "none",
                      transition: "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
                    }}
                  >
                    {renderDeptIcon(dept.iconType, dept.color, dept.light)}
                  </div>

                  {/* Reactive Live Beacon Tag */}
                  <div style={{ textAlign: "right" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: "11px",
                        fontWeight: 700,
                        background: dept.badgeBg,
                        color: dept.color,
                        padding: "4px 10px",
                        borderRadius: 20,
                        border: `1px solid ${dept.border}`,
                        boxShadow: isHover ? `0 0 10px ${dept.glow}` : "none",
                        transition: "box-shadow 0.2s ease",
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: dept.light,
                          boxShadow: `0 0 6px ${dept.light}`,
                          display: "inline-block",
                          animation: "pulse 1.5s infinite",
                        }}
                      />
                      {dept.tag}
                    </span>

                    <div
                      style={{
                        fontSize: "10.5px",
                        color: isHover ? dept.color : "var(--slate-soft)",
                        fontWeight: 600,
                        marginTop: 4,
                      }}
                    >
                      ● {dept.queueTime}
                    </div>
                  </div>
                </div>

                {/* Department Name */}
                <h3
                  style={{
                    fontSize: "20px",
                    fontWeight: 800,
                    marginBottom: 8,
                    color: "var(--navy)",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {dept.name}
                </h3>

                {/* Location & Hours with Glowing Accent */}
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: "12.5px",
                    color: dept.color,
                    fontWeight: 700,
                    background: dept.tint,
                    padding: "4px 10px",
                    borderRadius: 8,
                    border: `1px solid ${dept.border}`,
                    marginBottom: 14,
                  }}
                >
                  <span>📍 {dept.cabins}</span>
                  <span style={{ opacity: 0.5 }}>•</span>
                  <span>⏰ {dept.timing}</span>
                </div>

                {/* Description */}
                <p
                  style={{
                    fontSize: "13.5px",
                    color: "var(--slate)",
                    lineHeight: 1.55,
                    marginBottom: 16,
                  }}
                >
                  {dept.desc}
                </p>

                {/* Consultant Doctors Banner */}
                <div
                  style={{
                    fontSize: "12px",
                    color: "var(--slate)",
                    background: isHover ? "#ffffff" : "var(--paper)",
                    padding: "10px 14px",
                    borderRadius: 10,
                    border: isHover ? `1px solid ${dept.border}` : "1px solid var(--line)",
                    marginBottom: 22,
                    boxShadow: isHover ? "0 2px 8px rgba(0,0,0,0.03)" : "none",
                    transition: "all 0.2s ease",
                  }}
                >
                  👨‍⚕️ <strong>Consultants:</strong> {dept.doctors}
                </div>
              </div>

              {/* Reactive Interactive Check-In Button */}
              <div style={{ position: "relative", zIndex: 2 }}>
                <Link
                  href="/kiosk"
                  onClick={() => {
                    clearActiveSession();
                    saveActiveSession({ department: dept.code, language: "en" });
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "12px 18px",
                    borderRadius: "12px",
                    fontWeight: 700,
                    fontSize: "14px",
                    textDecoration: "none",
                    cursor: "pointer",
                    background: isHover
                      ? `linear-gradient(135deg, ${dept.color} 0%, ${dept.light} 100%)`
                      : "var(--paper)",
                    color: isHover ? "#ffffff" : "var(--navy)",
                    border: isHover
                      ? `1.5px solid ${dept.light}`
                      : "1.5px solid var(--line)",
                    boxShadow: isHover
                      ? `0 6px 20px ${dept.glow}`
                      : "none",
                    transform: isHover ? "translateY(-1px)" : "none",
                    transition: "all 0.25s ease",
                  }}
                >
                  <span>Check In for {dept.name.split(" ")[0]}</span>
                  <span
                    style={{
                      transform: isHover ? "translateX(4px)" : "none",
                      transition: "transform 0.2s ease",
                    }}
                  >
                    ➔
                  </span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
