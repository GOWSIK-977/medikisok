import "./globals.css";

export const metadata = {
  title: "AIIA Apex Medical Center — Smart OPD Intake & AI Clinical Kiosk",
  description:
    "Official outpatient clinical self-check-in portal for AIIA (All India Institute of Ayurveda) and Apex Medical Center. Voice-enabled multilingual patient intake, ABHA health record sync, and automated clinical summaries for attending physicians (SIH26047).",
  keywords: "AIIA, hospital, OPD, patient kiosk, AYUSH, Ayurveda, ABHA, ABDM, clinical triage, medical intake",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
