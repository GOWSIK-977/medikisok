/**
 * Gemini 3.6 Flash Multimodal Vision OCR & Clinical Analysis Provider for document-engine.
 * Reads actual prescription, lab report, or discharge summary images via Gemini Vision.
 * Produces structured clinical entities (doctor, patient, diagnoses, medications, advice)
 * and a concise AI clinical synopsis for the doctor's report.
 *
 * Fallback chain (for real image uploads):
 *   1. Gemini Vision  — best quality, structured JSON + synopsis
 *   2. Tesseract.js   — local offline OCR, raw text only (no quota needed)
 *   3. Mock provider  — ONLY used when imageBase64 is a placeholder (no real image uploaded)
 */

const { GoogleGenAI } = require('@google/genai');
const mockOcrProvider = require('./mockOcrProvider');
const entityExtractor = require('../extraction/entityExtractor');

const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
let ai = null;

if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
  console.log('[geminiVisionProvider] Google GenAI Vision OCR initialized.');
}

const MODEL_NAME = process.env.GEMINI_MODEL || process.env.GOOGLE_MODEL || 'gemini-3.5-flash-lite';

function extractResponseText(response) {
  if (!response) return '';
  if (typeof response.text === 'string' && response.text.trim()) return response.text.trim();

  const candidates = response?.candidates || [];
  const parts = candidates.flatMap((candidate) => candidate?.content?.parts || []);
  const text = parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .filter(Boolean)
    .join('\n')
    .trim();

  return text;
}

// Load Tesseract lazily (it is an optionalDependency)
let Tesseract = null;
try {
  Tesseract = require('tesseract.js');
} catch (_) {
  Tesseract = null;
}

// Known placeholder images that mean "no real document uploaded"
const PLACEHOLDER_SIGNATURES = [
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORUS5CYII=',
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
];

function isPlaceholderImage(base64Str) {
  if (!base64Str) return true;
  const clean = base64Str.includes(',') ? base64Str.split(',')[1] : base64Str;
  return PLACEHOLDER_SIGNATURES.some((sig) => clean.startsWith(sig.substring(0, 32)));
}

function detectMimeType(base64Str) {
  if (base64Str.startsWith('data:')) {
    const match = base64Str.match(/^data:([^;]+);base64,/);
    if (match) return match[1];
  }
  const clean = base64Str.includes(',') ? base64Str.split(',')[1] : base64Str;
  if (clean.startsWith('JVBERi0')) return 'application/pdf';
  if (clean.startsWith('iVBORw0KGgo')) return 'image/png';
  if (clean.startsWith('/9j/')) return 'image/jpeg';
  if (clean.startsWith('UklGR')) return 'image/webp';
  return 'image/jpeg';
}

async function generateVisionWithRetry(contents, retries = 2, delayMs = 1200) {
  if (!ai) return null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
      });
      return response;
    } catch (err) {
      const isTransient =
        err.message?.includes('503') ||
        err.message?.includes('429') ||
        err.message?.includes('demand') ||
        err.message?.includes('overloaded') ||
        err.message?.includes('UNAVAILABLE') ||
        err.message?.includes('RESOURCE_EXHAUSTED') ||
        err.message?.includes('quota');

      if (attempt < retries && isTransient) {
        console.warn(`[geminiVisionProvider] Transient error (${err.message.substring(0, 80)}...). Retrying attempt ${attempt + 1}/${retries} in ${delayMs}ms...`);
        await new Promise((r) => setTimeout(r, delayMs * Math.pow(1.5, attempt)));
        continue;
      }
      // Log the actual error reason clearly
      if (err.message?.includes('429') || err.message?.includes('quota') || err.message?.includes('RESOURCE_EXHAUSTED')) {
        console.warn('[geminiVisionProvider] Gemini API quota exceeded. Falling back to Tesseract.js OCR.');
      } else {
        console.warn('[geminiVisionProvider] Gemini Vision API error:', err.message?.substring(0, 120));
      }
      return null;
    }
  }
  return null;
}

/**
 * Tesseract.js local OCR fallback for real images when Gemini quota is exceeded.
 * Returns raw text only; entity extraction is done by entityExtractor.
 * Uses createWorker pattern to better isolate WASM crashes.
 */
async function recognizeWithTesseract(cleanBase64, documentType, patientName) {
  if (!Tesseract) {
    console.warn('[geminiVisionProvider] Tesseract.js not available.');
    return null;
  }

  return new Promise((resolve) => {
    let resolved = false;
    const safeResolve = (val) => {
      if (!resolved) {
        resolved = true;
        resolve(val);
      }
    };

    // Validate buffer before passing to Tesseract — minimum viable image is ~5KB for a real scan
    let buffer;
    try {
      buffer = Buffer.from(cleanBase64, 'base64');
      if (!buffer || buffer.length < 5000) {
        console.warn(`[geminiVisionProvider] Image buffer too small (${buffer?.length || 0} bytes) for Tesseract OCR — not a real scan. Skipping.`);
        return safeResolve(null);
      }
      // Validate magic bytes — must be a real JPEG, PNG, WEBP, or GIF
      const isJpeg = buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
      const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
      const isWebp = buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
      const isGif = buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46;
      if (!isJpeg && !isPng && !isWebp && !isGif) {
        console.warn('[geminiVisionProvider] Image has unrecognized format/magic bytes — skipping Tesseract to avoid WASM crash.');
        return safeResolve(null);
      }
    } catch (e) {
      console.warn('[geminiVisionProvider] Failed to decode base64 for Tesseract:', e.message);
      return safeResolve(null);
    }

    // Safety timeout — Tesseract can hang on certain bad images
    const timeout = setTimeout(() => {
      console.warn('[geminiVisionProvider] Tesseract OCR timed out after 25s.');
      safeResolve(null);
    }, 25000);

    (async () => {
      let worker = null;
      try {
        console.log('[geminiVisionProvider] Starting Tesseract.js createWorker for local OCR...');
        worker = await Tesseract.createWorker('eng', 1, { logger: () => {} });
        const { data } = await worker.recognize(buffer);
        await worker.terminate();
        worker = null;
        clearTimeout(timeout);

        const rawText = (data.text || '').trim();
        if (!rawText || rawText.length < 10) {
          console.warn('[geminiVisionProvider] Tesseract produced empty/short output.');
          return safeResolve(null);
        }

        console.log('[geminiVisionProvider] Tesseract OCR successful. Text length:', rawText.length);
        const extracted = entityExtractor.extractAll(rawText);
        const shortDescription = entityExtractor.generateShortDescription({
          documentType,
          doctor: extracted.doctor_name,
          clinic: extracted.clinic_or_hospital,
          date: extracted.document_date,
          diagnoses: extracted.extracted_diagnoses,
          medications: extracted.extracted_medications,
          advice: extracted.advice,
          rawText,
        });

        safeResolve({
          rawText,
          structuredData: {
            ...extracted,
            document_type: documentType,
            short_description: shortDescription || extracted.short_description,
            extracted_patient: extracted.extracted_patient || (patientName ? { name: patientName, age: null, gender: null } : null),
            _source: 'tesseract',
          },
        });
      } catch (err) {
        clearTimeout(timeout);
        if (worker) {
          try { await worker.terminate(); } catch (_) {}
        }
        console.warn('[geminiVisionProvider] Tesseract.js failed:', err.message?.substring(0, 100));
        safeResolve(null);
      }
    })();
  });
}


async function recognize({ documentType = 'prescription', imageBase64, patientName }) {
  // Use mock data ONLY for placeholder / demo images (no real document uploaded)
  if (!imageBase64 || isPlaceholderImage(imageBase64)) {
    console.log('[geminiVisionProvider] Placeholder or empty image — using mock data.');
    return mockOcrProvider.recognize({ documentType, imageBase64, patientName });
  }

  const mimeType = detectMimeType(imageBase64);
  const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

  // ─── STEP 1: Try Gemini Vision (best quality, full structured analysis) ───
  if (ai) {
    try {
      const prompt = `You are an expert clinical medical OCR & document analysis AI specialist at a hospital OPD kiosk.
Analyze this uploaded medical document (${documentType}).
Patient Name registered at kiosk: "${patientName || 'Unknown'}".
Doctor handwriting may be cursive, abbreviated, or shorthand. Read all printed and handwritten sections carefully.

EXTRACT AND RETURN A STRICT JSON OBJECT (NO MARKDOWN WRAPPING, NO PREAMBLE, NO EXTRANEOUS TEXT) with these exact fields:
{
  "rawText": "Complete verbatim transcription of all visible text and handwriting on the document, preserving line breaks",
  "doctor_name": "Full name of the prescribing doctor with titles and degrees (e.g. Dr. Himanshu Aggarwal, MBBS, MD)",
  "doctor_specialty": "Medical specialty if stated (e.g. Consultant Rheumatologist, General Physician, Cardiologist)",
  "clinic_or_hospital": "Clinic, hospital, or diagnostic center name and city",
  "document_date": "Date as written on document (format YYYY-MM-DD or DD/MM/YYYY)",
  "extracted_patient": {
    "name": "Patient full name as written on document (or \\"${patientName || 'Patient'}\\" if matching or omitted)",
    "age": null,
    "gender": null
  },
  "extracted_diagnoses": [
    "List of every clinical diagnosis, provisional impression, symptom, or finding written"
  ],
  "extracted_medications": [
    {
      "name": "Drug trade name or generic molecule",
      "dosage": "Dosage strength (e.g. 15mg, 500mg, 1 tab)",
      "frequency": "Frequency and timing (e.g. Once weekly, Twice daily / BD, OD before food)",
      "instructions": "Specific instructions or duration"
    }
  ],
  "extracted_investigations": [
    {
      "test_name": "Diagnostic lab or imaging test name",
      "value": "Reported value or result",
      "reference_range": "Normal reference range if written",
      "flag": "high or low or normal"
    }
  ],
  "advice": "Non-pharmacological advice, dietary restrictions, physiotherapy, or follow-up interval",
  "short_description": "A comprehensive 2-3 sentence clinical synopsis of this prescription/report for the attending OPD physician. Summarize: who prescribed it, on what date, the suspected/confirmed condition, key prescribed medications and regimen (with dosages and frequencies), and clinical advice."
}`;

      const imagePart = {
        inlineData: {
          mimeType,
          data: cleanBase64,
        },
      };

      const response = await generateVisionWithRetry([prompt, imagePart]);

      const text = extractResponseText(response);
      if (text) {
        let parsed = null;

        // Try direct parse first
        try {
          let cleaned = text;
          if (cleaned.startsWith('```json')) {
            cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
          } else if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
          }
          parsed = JSON.parse(cleaned);
        } catch (_) {
          // Extract JSON block using regex if wrapped in conversational text
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              parsed = JSON.parse(jsonMatch[0]);
            } catch (e2) {
              console.warn('[geminiVisionProvider] JSON regex match failed:', e2.message);
            }
          }
        }

        if (parsed && typeof parsed === 'object') {
          console.log('[geminiVisionProvider] Gemini Vision OCR succeeded:', {
            doctor: parsed.doctor_name,
            diagnoses: parsed.extracted_diagnoses?.length,
            medications: parsed.extracted_medications?.length,
            _source: 'gemini',
          });
          return {
            rawText: parsed.rawText || text,
            structuredData: { ...parsed, _source: 'gemini' },
          };
        }

        // Gemini returned text but not valid JSON — treat as raw OCR text
        console.log('[geminiVisionProvider] Gemini returned text (non-JSON). Using entity extractor.');
        const extracted = entityExtractor.extractAll(text);
        return {
          rawText: text,
          structuredData: {
            ...extracted,
            document_type: documentType,
            _source: 'gemini_text',
          },
        };
      }
    } catch (err) {
      console.warn('[geminiVisionProvider] Gemini Vision call failed:', err.message?.substring(0, 120));
    }
  }

  // ─── STEP 2: Tesseract.js fallback (real image, Gemini unavailable/over-quota) ───
  const tesseractResult = await recognizeWithTesseract(cleanBase64, documentType, patientName);
  if (tesseractResult) {
    return tesseractResult;
  }

  // ─── STEP 3: Last resort — entity extraction on empty text ───
  // Return a minimal structured result with the patient name so the upload doesn't silently fail
  console.warn('[geminiVisionProvider] All OCR methods failed. Returning minimal result.');
  return {
    rawText: '',
    structuredData: {
      document_type: documentType,
      doctor_name: null,
      doctor_specialty: null,
      clinic_or_hospital: null,
      document_date: null,
      extracted_patient: patientName ? { name: patientName, age: null, gender: null } : null,
      extracted_diagnoses: [],
      extracted_medications: [],
      extracted_investigations: [],
      advice: null,
      short_description: `Uploaded ${documentType} document (OCR could not be performed — Gemini API quota exceeded and Tesseract fallback failed). Please ask the patient to verbally describe any key medications or diagnoses from this document.`,
      _source: 'fallback_error',
    },
  };
}

module.exports = { recognize };
