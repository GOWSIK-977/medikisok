/**
 * Real Gemini LLM Provider for conversation-engine (Person 1)
 * Uses official @google/genai SDK with gemini-3.6-flash model and robust retry handling.
 */

const { GoogleGenAI } = require('@google/genai');

const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
let ai = null;

if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
  console.log('[geminiProvider] Google GenAI initialized successfully.');
} else {
  console.warn('[geminiProvider] Warning: GEMINI_API_KEY is not set. Gemini calls will fall back gracefully.');
}

const MODEL_NAME = process.env.GEMINI_MODEL || process.env.GOOGLE_MODEL || 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = Array.from(
  new Set([MODEL_NAME, 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest'])
);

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

/**
 * Robust caller with exponential retry for temporary Google API 503 / 429 spikes
 * and automatic fallback across supported Gemini Flash models.
 */
async function generateContentWithRetry(prompt, options = {}, retries = 2, delayMs = 600) {
  if (!ai) return null;
  const jsonMode = typeof options === 'object' && options?.jsonMode === true;
  if (typeof options === 'number') {
    retries = options;
  }

  for (const model of FALLBACK_MODELS) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const req = {
          model,
          contents: prompt,
        };
        if (jsonMode) {
          req.config = { responseMimeType: 'application/json' };
        }
        const response = await ai.models.generateContent(req);
        return response;
      } catch (err) {
        const msg = err?.message || '';
        const isNotFound = msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('no longer available');
        if (isNotFound) {
          console.warn(`[geminiProvider] Model ${model} unavailable (${msg.substring(0, 80)}). Trying next model...`);
          break;
        }
        const isTransient =
          msg.includes('503') ||
          msg.includes('429') ||
          msg.includes('demand') ||
          msg.includes('overloaded') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('RESOURCE_EXHAUSTED');

        if (attempt < retries && isTransient) {
          console.warn(`[geminiProvider] Gemini transient spike (${msg.substring(0, 60)}...). Retrying attempt ${attempt + 1}/${retries} in ${delayMs}ms...`);
          await new Promise((r) => setTimeout(r, delayMs * Math.pow(1.5, attempt)));
          continue;
        }
        console.warn('[geminiProvider] Gemini API unavailable or overloaded, falling back gracefully:', msg);
        return null;
      }
    }
  }
  return null;
}

/**
 * Safely parse JSON from Gemini markdown output block or raw string.
 */
function cleanAndParseJSON(text) {
  if (!text) return null;
  let raw = text.trim();
  if (raw.startsWith('```')) {
    raw = raw.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim();
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error('[geminiProvider] JSON parse error:', err.message, 'Raw text:', text);
    return null;
  }
}

/**
 * Extract structured value from raw answer text for a specific field.
 */
async function extractStructuredAnswer({ field, question, rawText }) {
  if (!ai || !rawText) {
    return { value: (rawText || '').trim(), confidence: 0.5 };
  }

  try {
    const prompt = `You are an expert clinical intake AI assistant.
Target field: "${field}"
Question asked: "${question}"
Patient response: "${rawText}"

Extract the clinical information corresponding to the target field from the patient's response.
Return ONLY a JSON object with this format:
{
  "value": "extracted clinical value as concise string",
  "confidence": 0.95
}
Do NOT invent symptoms or diagnosis. If nothing relevant is provided, return {"value": "${rawText}", "confidence": 0.5}.`;

    const response = await generateContentWithRetry(prompt, { jsonMode: true });
    const responseText = extractResponseText(response);
    if (responseText) {
      const parsed = cleanAndParseJSON(responseText);
      if (parsed && typeof parsed.value === 'string') {
        return { value: parsed.value, confidence: parsed.confidence || 0.85 };
      }
    }
  } catch (err) {
    console.warn('[geminiProvider] extractStructuredAnswer fallback to rawText:', err.message);
  }

  return { value: (rawText || '').trim(), confidence: 0.5 };
}

/**
 * Rephrase a question template naturally for the patient in their language.
 */
async function rephraseQuestion({ templateQuestion, context = {} }) {
  if (!ai || !templateQuestion) return templateQuestion;

  try {
    const language = context.language || 'en';
    let langInstruction = 'Rephrase in clear, empathetic English.';
    if (language.startsWith('hi')) langInstruction = 'Rephrase in natural, gentle Hindi.';
    if (language.startsWith('ta')) langInstruction = 'Rephrase in natural, polite Tamil.';

    const prompt = `You are a polite, empathetic medical kiosk intake assistant.
Original question: "${templateQuestion}"
Patient chief complaint: "${context.chiefComplaint || ''}"
${langInstruction}
Keep the question short, conversational, and direct. Ask ONLY the single question without greetings or filler.
Return ONLY the rephrased question text.`;

    const response = await generateContentWithRetry(prompt);
    const responseText = extractResponseText(response);
    if (responseText) {
      return responseText;
    }
  } catch (err) {
    console.warn('[geminiProvider] rephraseQuestion fallback to template:', err.message);
  }

  return templateQuestion;
}

/**
 * Real Gemini Red-Flag Detection with deterministic safety fallback.
 */
async function detectRedFlag({ transcript }) {
  const ruleBasedFlags = await require('./mockProvider').detectRedFlag({ transcript });

  if (!ai || !transcript || transcript.length === 0) {
    return ruleBasedFlags;
  }

  try {
    const fullTranscript = transcript.join('\n');
    const prompt = `You are a clinical safety agent reviewing a patient intake transcript at an OPD kiosk.
Review the following patient transcript for potential critical emergency red flags (e.g. severe chest pain, dyspnea, acute neurological weakness, severe bleeding, anaphylaxis, sudden severe headache).

Transcript:
${fullTranscript}

Return ONLY a JSON object with this shape:
{
  "flags": [
    {
      "flag": "descriptive_flag_name",
      "severity": "critical" | "high" | "moderate",
      "triggered_by": "exact phrase or symptom combination reported by patient"
    }
  ]
}
If no red flags are found, return {"flags": []}.
DO NOT diagnose diseases. Only identify concerning reported red-flag symptoms.`;

    const response = await generateContentWithRetry(prompt, { jsonMode: true });
    const responseText = extractResponseText(response);
    if (responseText) {
      const parsed = cleanAndParseJSON(responseText);
      if (parsed && Array.isArray(parsed.flags)) {
        const merged = [...ruleBasedFlags];
        for (const geminiFlag of parsed.flags) {
          if (geminiFlag.flag && !merged.some((f) => f.flag === geminiFlag.flag)) {
            merged.push(geminiFlag);
          }
        }
        return merged;
      }
    }
  } catch (err) {
    console.warn('[geminiProvider] detectRedFlag using rule-based fallback:', err.message);
  }

  return ruleBasedFlags;
}

/**
 * Dynamic Multi-field Extraction & Next Question Generation
 * Evaluates full patient context and dynamically decides the single next best question
 * for both General Medicine OPD and AYUSH OPD.
 */
async function extractAllEntitiesAndNextQuestion({ session, rawAnswerText, lastQuestion }) {
  if (!ai) return null;

  try {
    const currentSchema = session.schema || {};
    const patientLang = currentSchema.patient?.preferred_language || session.language || 'en';
    const transcriptHistory = session.transcript || [];
    const isAyush = (session.department === 'AYUSH') || (currentSchema.department === 'AYUSH');
    const patientTurns = transcriptHistory.filter((t) => t.startsWith('Patient:')).length;

    let langInstruction = 'English';
    if (patientLang.startsWith('hi')) langInstruction = 'Hindi (हिंदी)';
    if (patientLang.startsWith('ta')) langInstruction = 'Tamil (தமிழ்)';

    const prompt = isAyush
      ? `You are a warm, empathetic AYUSH wellness intake AI voice chatbot at an AYUSH hospital outpatient department (OPD).
Patient Info: ${JSON.stringify(currentSchema.patient || {})}

=== ALREADY COLLECTED CONTEXT ===
- Chief Complaint: "${currentSchema.chief_complaint?.text || ''}"
- Known HPI details: ${JSON.stringify(currentSchema.hpi || {})}
- Known AYUSH Observations: ${JSON.stringify(
          Object.fromEntries(
            Object.entries(currentSchema.ayushAssessment || {})
              .filter(([, v]) => v?.patientReported)
              .map(([k, v]) => [k, v.patientReported])
          )
        )}
- Known Medical/Allergy History: ${JSON.stringify({
          past_medical: currentSchema.past_medical_history || [],
          current_medications: currentSchema.drug_allergy_history?.current_medications || [],
          allergies: currentSchema.drug_allergy_history?.allergies || [],
        })}
- Conversation Transcript (${patientTurns} patient turn(s) so far):
${transcriptHistory.map((t, i) => `Turn ${i + 1}: ${t}`).join('\n')}

=== LATEST TURN ===
Last Question Asked: "${lastQuestion?.prompt || 'Initial intake'}"
Patient Latest Response: "${rawAnswerText}"

=== INSTRUCTIONS ===
1. EXTRACT ALL CLINICAL & AYUSH OBSERVATIONS from the patient's latest response (current symptoms, duration/onset, triggers, hunger/digestion/acidity, bowel habits, cold/heat sensitivity & skin, diet/food preferences, sleep quality, stamina/fatigue, stress/mood, body build, lifestyle/hydration, past illnesses, current medications, allergies).
2. DO NOT use technical Sanskrit terms (like Prakriti, Agni, Koshtha, Dosha) in your spoken question to the patient — ask in natural, everyday ${langInstruction}!
3. DO NOT re-ask anything already answered in the transcript or context above.
4. Generate ONE brief, natural, empathetic spoken reply + follow-up question in ${langInstruction}:
   - Briefly acknowledge what the patient just shared in a few natural words, then ask the single most relevant next question based on what they said (e.g., if they mention headache/acidity/joint pain, naturally ask about duration/triggers or digestion/sleep next).
   - Keep it concise (1-2 short sentences total) so it sounds great spoken aloud by voice TTS!
   - Also provide 3 short, tap-friendly "suggested_replies" in ${langInstruction} that a patient might answer to this new question.
5. DO NOT diagnose Doshas or diseases.
6. Set action to "complete" once chief symptoms, onset/triggers, key daily patterns (digestion/bowel/sleep/temperature/diet), and medical/allergy history are sufficiently covered (typically 6-9 turns).

Return ONLY a JSON object matching this exact schema:
{
  "extracted_fields": {
    "chief_complaint": "string or null",
    "duration": "string or null",
    "onset": "string or null",
    "severity": "string or null",
    "associated_symptoms": "string or null",
    "exacerbating_factors": "string or null",
    "relieving_factors": "string or null",
    "past_medical_history": "string or null",
    "current_medications": ["medication name/dose string"],
    "allergies": ["allergy string"],
    "personal_history": "string or null",
    "ayush_assessment": {
      "vikriti": "string or null",
      "agni": "string or null",
      "koshtha": "string or null",
      "prakriti": "string or null",
      "satmya": "string or null",
      "nidra": "string or null",
      "vyayama_shakti": "string or null",
      "sattva": "string or null",
      "samhanana": "string or null",
      "pramana": "string or null",
      "sara": "string or null",
      "ahara_shakti": "string or null",
      "vihara": "string or null"
    }
  },
  "action": "ask_question" | "complete",
  "question": "Short empathetic acknowledgement + single follow-up question in ${langInstruction}",
  "target_field": "field_name_being_asked_about",
  "suggested_replies": ["Short reply 1", "Short reply 2", "Short reply 3"],
  "reason": "Brief rationale"
}`
      : `You are a warm, empathetic medical intake AI voice chatbot conducting a patient interview at a hospital OPD kiosk.
Patient Info: ${JSON.stringify(currentSchema.patient || {})}

=== PATIENT CONTEXT ALREADY COLLECTED ===
- Chief Complaint: "${currentSchema.chief_complaint?.text || ''}" (Duration: "${currentSchema.chief_complaint?.duration || ''}")
- Known HPI details: ${JSON.stringify(currentSchema.hpi || {})}
- Known Review of Systems: ${JSON.stringify(currentSchema.review_of_systems || {})}
- Known Medical/Surgical/Drug History: ${JSON.stringify({
          past_medical_history: currentSchema.past_medical_history || [],
          past_surgical_history: currentSchema.past_surgical_history || [],
          current_medications: currentSchema.drug_allergy_history?.current_medications || [],
          allergies: currentSchema.drug_allergy_history?.allergies || [],
          family: currentSchema.family_history_raw || null,
          personal: currentSchema.personal_history_raw || null,
        })}
- Conversation Transcript (${patientTurns} patient turn(s) so far):
${transcriptHistory.map((t, i) => `Turn ${i + 1}: ${t}`).join('\n')}

=== LATEST TURN ===
Last Question Asked: "${lastQuestion?.prompt || 'Initial intake'}"
Patient Latest Response: "${rawAnswerText}"

=== INSTRUCTIONS ===
1. EXTRACT ALL NEW CLINICAL INFORMATION from the patient's latest response (chief complaint, duration, onset, location, character/quality, severity, radiation, timing, associated symptoms, exacerbating/relieving factors, review of systems, past illnesses, past surgeries, current medications, allergies, family history, personal habits).
2. DO NOT ASK FOR INFORMATION THAT HAS ALREADY BEEN PROVIDED in the context or transcript above (e.g. if onset/duration, severity, or associated symptoms were already mentioned in an earlier answer, NEVER ask for them again!).
3. Dynamically adapt your next question directly to what the patient just told you:
   - Briefly acknowledge what the patient said in a natural, empathetic clause, then ask ONE clear, focused follow-up question in ${langInstruction} for the most clinically important missing detail (e.g., SOCRATES follow-up specific to their symptom -> key associated/red-flag check -> past medical conditions/medications/allergies).
   - Keep the entire response concise (1-2 short sentences) so it sounds natural when spoken aloud automatically via voice!
   - Provide 3 short, tap-friendly "suggested_replies" in ${langInstruction} tailored directly to this follow-up question.
   - DO NOT suggest diagnoses or diseases or invent symptoms.
4. Set action to "complete" once you have gathered the chief complaint, key HPI details (onset/duration, severity/character, associated symptoms), and essential history (past medical conditions, current medications, and drug allergies) — typically 5 to 8 turns.

Return ONLY a JSON object matching this exact schema:
{
  "extracted_fields": {
    "chief_complaint": "string or null",
    "duration": "string or null",
    "onset": "string or null",
    "location": "string or null",
    "character": "string or null",
    "severity": "string or null",
    "radiation": "string or null",
    "timing": "string or null",
    "associated_symptoms": "string or null",
    "exacerbating_factors": "string or null",
    "relieving_factors": "string or null",
    "review_of_systems": {
      "cardiovascular": "string or null",
      "respiratory": "string or null",
      "gastrointestinal": "string or null",
      "genitourinary": "string or null",
      "neurological": "string or null",
      "musculoskeletal": "string or null",
      "general": "string or null"
    },
    "past_medical_history": "string or null",
    "past_surgical_history": "string or null",
    "current_medications": ["medication string"],
    "allergies": ["allergy string"],
    "drug_allergy_history": "string or null",
    "family_history": "string or null",
    "personal_history": "string or null"
  },
  "action": "ask_question" | "complete",
  "question": "Short empathetic acknowledgement + exact single question in ${langInstruction}",
  "target_field": "field_name_being_asked_about",
  "suggested_replies": ["Short reply 1", "Short reply 2", "Short reply 3"],
  "reason": "Brief rationale for asking this question"
}`;

    const response = await generateContentWithRetry(prompt, { jsonMode: true });
    const responseText = extractResponseText(response);
    if (responseText) {
      const parsed = cleanAndParseJSON(responseText);
      if (parsed && (parsed.action === 'ask_question' || parsed.action === 'complete')) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[geminiProvider] extractAllEntitiesAndNextQuestion error:', err.message);
  }

  return null;
}

/**
 * Full Transcript Extraction
 * Takes the entire conversation transcript and generates comprehensive structured schema fields.
 */
async function extractFullTranscript({ transcript, schema = {}, department = 'GENERAL_MEDICINE' }) {
  if (!ai || !transcript || transcript.length === 0) return null;

  const isAyush = (schema?.department === 'AYUSH') || (department === 'AYUSH');

  try {
    const fullTranscript = transcript.join('\n');
    const prompt = isAyush
      ? `You are an expert clinical summarizer at an AYUSH hospital outpatient department (OPD).
Review the full patient intake conversation transcript below:

=== TRANSCRIPT ===
${fullTranscript}

=== CLINICAL SAFETY INSTRUCTIONS ===
1. Extract all clinical information gathered during intake into structured JSON.
2. DO NOT make definitive Dosha diagnoses (do NOT assert "Patient is Pitta Prakriti"). Instead, record the patient's reported physical characteristics, symptoms, digestion, bowels, sleep, build, etc. as observed indicators.
3. Internally map the patient's natural responses to the AYUSH assessment categories.
4. Return ONLY valid JSON matching this schema:
{
  "chief_complaint": "primary symptom or reason for visit (concise string)",
  "hpi": {
    "onset": "when it started or duration",
    "location": "body location or null",
    "character": "quality of symptom or null",
    "severity": "mild / moderate / severe / rating or null",
    "radiation": "radiation area or null",
    "associated_symptoms": "associated symptoms or null",
    "exacerbating_factors": "triggers or worsening factors or null",
    "relieving_factors": "relieving factors or null"
  },
  "ayush_assessment": {
    "prakriti": "reported thermal tolerance (cold/heat sensitivity) and skin type (dry/oily/normal)",
    "vikriti": "current symptoms, recent physical changes and aggravations",
    "agni": "reported hunger and digestion status (acidity, gas, bloating, heaviness)",
    "koshtha": "reported stool and bowel habits (regular, hard/constipated, loose)",
    "sara": "reported vitality, endurance and fatigue level",
    "samhanana": "reported body build and compactness (slender, medium, broad frame)",
    "pramana": "body frame and weight stability observations",
    "satmya": "reported food habits, taste cravings, dietary suitability and intolerances",
    "sattva": "reported stress coping, emotional temperament, and mental focus",
    "ahara_shakti": "reported appetite and food intake capacity",
    "vyayama_shakti": "reported physical exercise level and stamina",
    "nidra": "reported sleep quality, duration, and morning waking freshness",
    "vihara": "reported daily lifestyle, hydration, tea/coffee, smoking or alcohol habits",
    "vaya": "age category"
  },
  "past_medical_history": "known chronic conditions (diabetes, hypertension, thyroid, etc.) or null",
  "past_surgical_history": "past surgeries or null",
  "drug_allergy_history": "known allergies to medicines or food or null",
  "family_history": "family history or null",
  "personal_history": "diet, lifestyle, hydration, and personal habits or null"
}`
      : `You are an expert clinical summarizer at a hospital OPD kiosk.
Review the full patient intake conversation transcript below:

=== TRANSCRIPT ===
${fullTranscript}

=== INSTRUCTIONS ===
Extract all clinical information gathered during the intake into structured JSON.
Do NOT invent symptoms or make medical diagnoses.
Return ONLY valid JSON matching this schema:
{
  "chief_complaint": "primary symptom or reason for visit (concise string in English)",
  "duration": "duration of primary symptom or null",
  "hpi": {
    "onset": "when it started or duration",
    "location": "body location or null",
    "character": "quality of symptom (e.g. sharp, throbbing, dull) or null",
    "severity": "mild / moderate / severe / rating or null",
    "radiation": "radiation area or null",
    "timing": "constant / intermittent / time of day or null",
    "associated_symptoms": "associated symptoms or null",
    "exacerbating_factors": "triggers or worsening factors or null",
    "relieving_factors": "relieving factors or medications tried or null"
  },
  "review_of_systems": {
    "cardiovascular": "string or null",
    "respiratory": "string or null",
    "gastrointestinal": "string or null",
    "genitourinary": "string or null",
    "neurological": "string or null",
    "musculoskeletal": "string or null",
    "general": "string or null"
  },
  "past_medical_history": "known chronic conditions or null",
  "past_surgical_history": "past surgeries or null",
  "current_medications": ["medication name and dosage if mentioned"],
  "allergies": ["allergy substance if mentioned"],
  "drug_allergy_history": "known medications and allergies summary or null",
  "family_history": "family history or null",
  "personal_history": "smoking/diet/lifestyle or null"
}`;

    const response = await generateContentWithRetry(prompt, { jsonMode: true });
    const responseText = extractResponseText(response);
    if (responseText) {
      const parsed = cleanAndParseJSON(responseText);
      if (parsed && (parsed.chief_complaint || parsed.hpi || parsed.ayush_assessment)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[geminiProvider] extractFullTranscript error:', err.message);
  }

  return null;
}

module.exports = {
  extractStructuredAnswer,
  rephraseQuestion,
  detectRedFlag,
  extractAllEntitiesAndNextQuestion,
  extractFullTranscript,
};

