"use client";

import { useState } from "react";
import Link from "next/link";

/**
 * HospitalLogo - Ultra-attractive, reactive medical emblem with dynamic lights,
 * heartbeat pulse animation, and theme-connected neon glow.
 *
 * @param {Object} props
 * @param {'sm'|'md'|'lg'|'xl'} props.size - Size variant
 * @param {boolean} props.showText - Show MediKiosk typography
 * @param {boolean} props.showBadge - Show AIIA · AYUSH badge
 * @param {boolean} props.showSubtitle - Show full institute subtitle
 * @param {boolean} props.lightTheme - Invert colors for dark backgrounds
 * @param {string} props.href - Custom link destination or null
 */
export default function HospitalLogo({
  size = "md",
  showText = true,
  showBadge = true,
  showSubtitle = true,
  lightTheme = false,
  href = "/",
}) {
  const [isHovered, setIsHovered] = useState(false);

  // Dimension mapping
  const sizeMap = {
    sm: { box: 36, icon: 20, font: 17, badge: 9.5, sub: 10.5 },
    md: { box: 46, icon: 26, font: 21, badge: 10.5, sub: 12 },
    lg: { box: 56, icon: 32, font: 24, badge: 11.5, sub: 13 },
    xl: { box: 72, icon: 42, font: 30, badge: 13, sub: 14 },
  };

  const dims = sizeMap[size] || sizeMap.md;

  const logoContent = (
    <div
      className="hospital-logo-container"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: size === "sm" ? 10 : 14,
        textDecoration: "none",
        cursor: "pointer",
        position: "relative",
      }}
    >
      {/* Reactive Emblem Frame with Ambient Light Rays */}
      <div
        style={{
          position: "relative",
          width: dims.box,
          height: dims.box,
          flexShrink: 0,
        }}
      >
        {/* Layer 1: Ambient Breathing Neon Halo */}
        <div
          style={{
            position: "absolute",
            inset: -4,
            borderRadius: dims.box * 0.36,
            background: isHovered
              ? "radial-gradient(circle, rgba(20, 184, 166, 0.75) 0%, rgba(14, 124, 123, 0.4) 50%, transparent 80%)"
              : "radial-gradient(circle, rgba(14, 124, 123, 0.45) 0%, rgba(20, 184, 166, 0.2) 50%, transparent 75%)",
            filter: "blur(8px)",
            opacity: isHovered ? 1 : 0.75,
            transform: isHovered ? "scale(1.2)" : "scale(1)",
            transition: "all 0.35s cubic-bezier(0.16, 1, 0.3, 1)",
            animation: "logoHaloBreathe 3s ease-in-out infinite alternate",
            pointerEvents: "none",
          }}
        />

        {/* Layer 2: Rotating Cyber-Medical Light Ring */}
        <div
          style={{
            position: "absolute",
            inset: -2,
            borderRadius: dims.box * 0.34,
            background: "conic-gradient(from 0deg, #14b8a6, #0e7c7b, #10b981, #06b6d4, #14b8a6)",
            opacity: isHovered ? 0.95 : 0.6,
            transform: isHovered ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 1.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease",
            animation: "logoBorderSpin 8s linear infinite",
            padding: 1.5,
          }}
        />

        {/* Layer 3: Main Dimensional Emblem Body */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            borderRadius: dims.box * 0.32,
            background: "linear-gradient(135deg, #093f3e 0%, #0d1e38 55%, #052625 100%)",
            border: "1px solid rgba(45, 212, 191, 0.45)",
            boxShadow: isHovered
              ? "0 8px 24px rgba(14, 124, 123, 0.55), inset 0 1px 2px rgba(255, 255, 255, 0.35), inset 0 -2px 6px rgba(0, 0, 0, 0.6)"
              : "0 4px 14px rgba(14, 124, 123, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.25), inset 0 -1px 3px rgba(0, 0, 0, 0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            transform: isHovered ? "translateY(-2px) scale(1.04)" : "none",
            transition: "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          {/* Subtle Grid / Circuit Accent */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage:
                "radial-gradient(rgba(20, 184, 166, 0.2) 1px, transparent 1px)",
              backgroundSize: "6px 6px",
              opacity: 0.6,
              pointerEvents: "none",
            }}
          />

          {/* Light Sweep Shimmer Beam */}
          <div
            style={{
              position: "absolute",
              top: -50,
              left: isHovered ? "150%" : "-100%",
              width: "40%",
              height: "200%",
              background:
                "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent)",
              transform: "rotate(30deg)",
              transition: "left 0.75s ease",
              pointerEvents: "none",
            }}
          />

          {/* High-Tech Medical Cross & ECG Pulse SVG */}
          <svg
            width={dims.icon}
            height={dims.icon}
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{
              position: "relative",
              zIndex: 2,
              filter: isHovered
                ? "drop-shadow(0 0 6px #2dd4bf)"
                : "drop-shadow(0 0 3px rgba(45, 212, 191, 0.6))",
              transition: "filter 0.3s ease",
            }}
          >
            <defs>
              <linearGradient id="crossGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#2dd4bf" />
                <stop offset="50%" stopColor="#14b8a6" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <linearGradient id="pulseGlow" x1="0" y1="0" x2="32" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
                <stop offset="50%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#5eead4" />
              </linearGradient>
            </defs>

            {/* Glowing Medical Cross Background Geometry */}
            <path
              d="M12 4C12 2.89543 12.8954 2 14 2H18C19.1046 2 20 2.89543 20 4V12H28C29.1046 12 30 12.8954 30 14V18C30 19.1046 29.1046 20 28 20H20V28C20 29.1046 19.1046 30 18 30H14C12.8954 30 12 29.1046 12 28V20H4C2.89543 20 2 19.1046 2 18V14C2 12.8954 2.89543 12 4 12H12V4Z"
              fill="url(#crossGrad)"
              fillOpacity={isHovered ? 0.35 : 0.22}
              stroke="url(#crossGrad)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />

            {/* Central Heartbeat / ECG Cardiac Rhythm Line */}
            <path
              className="ecg-line"
              d="M3 16H8L11 11L14 21L17 8L20 22L22 14L24 16H29"
              stroke="url(#pulseGlow)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                strokeDasharray: 60,
                strokeDashoffset: isHovered ? 0 : 0,
                animation: "ecgPulseSweep 2.2s cubic-bezier(0.4, 0, 0.2, 1) infinite",
              }}
            />

            {/* Central Pulse Light Node */}
            <circle
              cx="17"
              cy="8"
              r={isHovered ? "2.6" : "2"}
              fill="#ffffff"
              style={{
                filter: "drop-shadow(0 0 4px #5eead4)",
                animation: "nodeBlink 1.4s ease-in-out infinite alternate",
                transition: "r 0.3s ease",
              }}
            />
          </svg>
        </div>
      </div>

      {/* Typography & Brand Accreditations */}
      {showText && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                fontSize: dims.font,
                fontWeight: 800,
                color: lightTheme ? "#ffffff" : "var(--navy)",
                letterSpacing: "-0.03em",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                transition: "color 0.2s ease",
              }}
            >
              Medi
              <span
                style={{
                  background: "linear-gradient(135deg, var(--teal-light) 0%, #10b981 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  fontWeight: 900,
                  filter: isHovered ? "drop-shadow(0 0 8px rgba(20, 184, 166, 0.4))" : "none",
                  transition: "filter 0.3s ease",
                }}
              >
                Kiosk
              </span>
            </span>

            {/* Reactive Online Status Pip */}
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: "10px",
                color: "#10b981",
                fontWeight: 700,
                background: "rgba(16, 185, 129, 0.12)",
                padding: "2px 6px",
                borderRadius: 999,
                border: "1px solid rgba(16, 185, 129, 0.3)",
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#10b981",
                  boxShadow: "0 0 6px #10b981",
                  display: "inline-block",
                  animation: "pulse 1.6s infinite",
                }}
              />
              ONLINE
            </span>

            {showBadge && (
              <span
                style={{
                  fontSize: dims.badge,
                  background: lightTheme ? "rgba(20, 184, 166, 0.2)" : "var(--teal-tint)",
                  color: lightTheme ? "#5eead4" : "var(--teal-dark)",
                  padding: "2px 7px",
                  borderRadius: 6,
                  fontWeight: 700,
                  border: lightTheme
                    ? "1px solid rgba(45, 212, 191, 0.35)"
                    : "1px solid var(--teal-border)",
                  letterSpacing: "0.02em",
                  boxShadow: isHovered ? "0 0 10px rgba(20, 184, 166, 0.25)" : "none",
                  transition: "box-shadow 0.25s ease",
                }}
              >
                AIIA · AYUSH
              </span>
            )}
          </div>

          {showSubtitle && (
            <div
              style={{
                fontSize: dims.sub,
                color: lightTheme ? "#94a3b8" : "var(--slate)",
                fontWeight: 500,
                marginTop: 1,
                letterSpacing: "-0.01em",
              }}
            >
              All India Institute of Ayurveda & Apex Medical Center
            </div>
          )}
        </div>
      )}

      {/* Global Embedded Styles for Logo Animations */}
      <style jsx>{`
        @keyframes logoHaloBreathe {
          0% {
            opacity: 0.55;
            transform: scale(0.96);
          }
          100% {
            opacity: 0.9;
            transform: scale(1.15);
          }
        }
        @keyframes logoBorderSpin {
          0% {
            filter: hue-rotate(0deg);
          }
          100% {
            filter: hue-rotate(360deg);
          }
        }
        @keyframes ecgPulseSweep {
          0% {
            stroke-dashoffset: 60;
            opacity: 0.4;
          }
          40% {
            stroke-dashoffset: 0;
            opacity: 1;
          }
          70% {
            stroke-dashoffset: -30;
            opacity: 0.8;
          }
          100% {
            stroke-dashoffset: -60;
            opacity: 0.4;
          }
        }
        @keyframes nodeBlink {
          0% {
            opacity: 0.6;
            transform: scale(0.85);
          }
          100% {
            opacity: 1;
            transform: scale(1.25);
          }
        }
      `}</style>
    </div>
  );

  if (href) {
    return (
      <Link href={href} style={{ textDecoration: "none" }}>
        {logoContent}
      </Link>
    );
  }

  return logoContent;
}
