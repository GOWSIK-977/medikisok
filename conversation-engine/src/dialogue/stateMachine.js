const llm = require('../llm');
const qb = require('./questionBank');

// Fixed section order for a full history. HPI's internal field order is
// decided dynamically once we know the chief complaint category.
const SECTION_ORDER = [
  'chief_complaint',
  'hpi',
  'review_of_systems',
  'past_medical_history',
  'past_surgical_history',
  'drug_allergy_history',
  'family_history',
  'personal_history',
];

function firstQuestion(session) {
  const lang = session?.schema?.patient?.preferred_language || session?.language || 'en';
  if (session && session.department === 'AYUSH') {
    session.currentSection = 'ayush_intake';
    session.ayushIndex = 0;
    return nextAyushQuestion(session);
  }
  return {
    section: 'chief_complaint',
    field: 'text',
    prompt: qb.getGeneralMedicineInitialQuestion(lang),
  };
}

/**
 * Given the current session state, decide the next question to ask.
 * Returns null when the interview is complete.
 */
function computeNextQuestion(session) {
  if (session.currentSection === 'ayush_intake' || session.currentSection === 'ayush_dashavidha_pariksha') {
    const q = nextAyushQuestion(session);
    if (q) return q;
    session.currentSection = 'done';
    return null;
  }

  const sectionIdx = SECTION_ORDER.indexOf(session.currentSection);

  if (session.currentSection === 'chief_complaint') {
    // Chief complaint just answered -> move into HPI, using the detected
    // complaint category to pick the SOCRATES field order.
    session.complaintCategory = qb.detectComplaintCategory(session.schema.chief_complaint.text_en || session.schema.chief_complaint.text);
    session.hpiFieldOrder = qb.getHpiFieldOrder(session.complaintCategory);
    session.hpiFieldIndex = 0;
    session.currentSection = 'hpi';
    return nextHpiQuestion(session);
  }

  if (session.currentSection === 'hpi') {
    const q = nextHpiQuestion(session);
    if (q) return q;
    // HPI done -> move to ROS
    session.currentSection = 'review_of_systems';
    session.rosIndex = 0;
    return nextRosQuestion(session);
  }

  if (session.currentSection === 'review_of_systems') {
    const q = nextRosQuestion(session);
    if (q) return q;
    return advanceToNextGenericSection(session, sectionIdx);
  }

  // Generic single-question sections (past medical, surgical, drug/allergy, family, personal)
  if (['past_medical_history', 'past_surgical_history', 'drug_allergy_history', 'family_history', 'personal_history'].includes(session.currentSection)) {
    return advanceToNextGenericSection(session, sectionIdx);
  }

  return null; // interview complete
}

function nextAyushQuestion(session) {
  const questions = qb.AYUSH_INTAKE_QUESTIONS;
  if (!questions || session.ayushIndex >= questions.length) return null;
  const q = questions[session.ayushIndex];
  const lang = session.schema?.patient?.preferred_language || session.language || 'en';
  return {
    section: 'ayush_intake',
    field: q.field,
    ayushField: q.ayushField,
    domainLabel: q.domainLabel,
    prompt: qb.getAyushQuestionPrompt(q, lang),
    options: q.options,
    category: q.category,
    step: session.ayushIndex + 1,
    totalSteps: questions.length,
  };
}

function nextHpiQuestion(session) {
  const fields = session.hpiFieldOrder;
  if (!fields || session.hpiFieldIndex >= fields.length) return null;
  const field = fields[session.hpiFieldIndex];
  const lang = session.schema?.patient?.preferred_language || session.language || 'en';
  return {
    section: 'hpi',
    field,
    prompt: qb.getHpiQuestionPrompt(field, lang),
  };
}

function nextRosQuestion(session) {
  const questions = qb.ROS_QUESTIONS;
  if (!questions || session.rosIndex >= questions.length) return null;
  const rosItem = questions[session.rosIndex];
  const lang = session.schema?.patient?.preferred_language || session.language || 'en';
  return {
    section: 'review_of_systems',
    field: rosItem.system,
    prompt: qb.getRosQuestionPrompt(rosItem, lang),
  };
}

function advanceToNextGenericSection(session, currentIdx) {
  const nextIdx = currentIdx + 1;
  if (nextIdx >= SECTION_ORDER.length) {
    if (session.department === 'AYUSH') {
      session.currentSection = 'ayush_intake';
      session.ayushIndex = 0;
      return nextAyushQuestion(session);
    }
    session.currentSection = 'done';
    return null;
  }
  const nextSection = SECTION_ORDER[nextIdx];
  session.currentSection = nextSection;

  if (nextSection === 'review_of_systems') {
    session.rosIndex = 0;
    return nextRosQuestion(session);
  }

  const lang = session.schema?.patient?.preferred_language || session.language || 'en';
  const prompt = qb.getHistorySectionPrompt(nextSection, lang);
  return { section: nextSection, field: 'text', prompt };
}

/**
 * Record a patient's answer to the current question into session.schema,
 * run red-flag detection, and compute the next adaptive question.
 */
async function submitAnswer(session, currentQuestion, rawAnswerText) {
  session.transcript.push(`Patient: ${rawAnswerText}`);

  const isAyush = session.department === 'AYUSH' || session.schema?.department === 'AYUSH' ||
    session.currentSection === 'ayush_intake' || session.currentSection === 'ayush_dashavidha_pariksha';

  let nextQuestion = null;
  let dynamicProcessed = false;

  // Run dynamic entity extraction + adaptive next question and red flag detection in parallel
  const [dynamicResult, detectedFlags] = await Promise.all([
    (typeof llm.extractAllEntitiesAndNextQuestion === 'function')
      ? llm.extractAllEntitiesAndNextQuestion({
          session,
          rawAnswerText,
          lastQuestion: currentQuestion,
        }).catch((err) => {
          console.warn('[stateMachine] Dynamic extraction notice:', err.message);
          return null;
        })
      : Promise.resolve(null),
    llm.detectRedFlag({ transcript: session.transcript }).catch((err) => {
      console.warn('[stateMachine] Red flag detection notice:', err.message);
      return [];
    }),
  ]);

  if (dynamicResult && dynamicResult.extracted_fields) {
    dynamicProcessed = true;
    mergeExtractedFieldsToSchema(session, dynamicResult.extracted_fields);

    const patientTurns = session.transcript.filter((t) => t.startsWith('Patient:')).length;
    const hasChiefComplaint = !!(session.schema?.chief_complaint?.text || session.schema?.chief_complaint?.text_en);
    const hasCoreDetails = !!(session.schema?.hpi?.onset || session.schema?.chief_complaint?.duration) &&
      !!(session.schema?.drug_allergy_history_raw || session.schema?.past_medical_history_raw);
    const minTurns = isAyush ? 4 : 3;
    const maxTurns = 12;
    const hasEnoughData = hasChiefComplaint && (patientTurns >= minTurns || (patientTurns >= 2 && hasCoreDetails));

    if (dynamicResult.action === 'complete' && hasEnoughData) {
      session.currentSection = 'done';
      nextQuestion = null;
    } else if (patientTurns >= maxTurns) {
      session.currentSection = 'done';
      nextQuestion = null;
    } else if (dynamicResult.question && dynamicResult.question.trim()) {
      session.currentSection = isAyush ? 'ayush_intake' : 'hpi';
      nextQuestion = {
        section: session.currentSection,
        field: dynamicResult.target_field || 'followup',
        prompt: dynamicResult.question.trim(),
        suggestedReplies: Array.isArray(dynamicResult.suggested_replies)
          ? dynamicResult.suggested_replies.filter((s) => typeof s === 'string' && s.trim()).slice(0, 4)
          : [],
      };
    } else {
      dynamicProcessed = false;
    }
  }

  // Fallback ONLY if LLM is in mock mode or unavailable
  if (!dynamicProcessed && nextQuestion === null && session.currentSection !== 'done') {
    if (isAyush) {
      mapAyushFallbackAnswer(session, currentQuestion, rawAnswerText);
      session.ayushIndex = (session.ayushIndex || 0) + 1;
      nextQuestion = computeNextQuestion(session);
    } else {
      const { value } = await llm.extractStructuredAnswer({
        field: currentQuestion.field,
        question: currentQuestion.prompt,
        rawText: rawAnswerText,
      });

      writeAnswerToSchema(session, currentQuestion, value);

      if (session.currentSection === 'hpi') session.hpiFieldIndex += 1;
      if (session.currentSection === 'review_of_systems') session.rosIndex += 1;

      nextQuestion = computeNextQuestion(session);
      // Skip HPI fields that were already populated earlier
      while (nextQuestion && nextQuestion.section === 'hpi' && session.schema?.hpi?.[nextQuestion.field]) {
        session.hpiFieldIndex += 1;
        nextQuestion = computeNextQuestion(session);
      }
    }
  }

  // Record newly detected red flags
  const newlyTriggered = [];
  for (const rf of (detectedFlags || [])) {
    const alreadyKnown = session.schema.red_flags.some((existing) => existing.flag === rf.flag);
    if (!alreadyKnown) {
      const withTimestamp = { ...rf, timestamp: new Date().toISOString() };
      session.schema.red_flags.push(withTimestamp);
      newlyTriggered.push(withTimestamp);
    }
  }

  return { nextQuestion, redFlags: newlyTriggered, sessionComplete: nextQuestion === null };
}

function mapAyushFallbackAnswer(session, currentQuestion, rawAnswerText) {
  const field = currentQuestion?.field;
  const ayushField = currentQuestion?.ayushField || field;

  if (session.schema.ayushAssessment) {
    if (ayushField && session.schema.ayushAssessment[ayushField]) {
      session.schema.ayushAssessment[ayushField].patientReported = rawAnswerText;
    }
    if (field === 'hunger_digestion') {
      if (session.schema.ayushAssessment.agni) session.schema.ayushAssessment.agni.patientReported = rawAnswerText;
      if (session.schema.ayushAssessment.ahara_shakti) session.schema.ayushAssessment.ahara_shakti.patientReported = rawAnswerText;
    }
    if (field === 'bowel_habits' && session.schema.ayushAssessment.koshtha) {
      session.schema.ayushAssessment.koshtha.patientReported = rawAnswerText;
    }
    if (field === 'exercise_strength') {
      if (session.schema.ayushAssessment.vyayama_shakti) session.schema.ayushAssessment.vyayama_shakti.patientReported = rawAnswerText;
      if (session.schema.ayushAssessment.sara) session.schema.ayushAssessment.sara.patientReported = rawAnswerText;
    }
    if (field === 'body_build') {
      if (session.schema.ayushAssessment.samhanana) session.schema.ayushAssessment.samhanana.patientReported = rawAnswerText;
      if (session.schema.ayushAssessment.pramana) session.schema.ayushAssessment.pramana.patientReported = rawAnswerText;
    }
  }

  if (field === 'current_symptoms' || ayushField === 'vikriti') {
    session.schema.chief_complaint.text = rawAnswerText;
    session.schema.chief_complaint.text_en = rawAnswerText;
  }
  if (field === 'general_medical_history') {
    session.schema.past_medical_history_raw = rawAnswerText;
    mergePastMedicalHistory(session.schema, rawAnswerText);
  }
  if (field === 'food_habits') {
    session.schema.personal_history_raw = (session.schema.personal_history_raw ? session.schema.personal_history_raw + '; ' : '') + 'Diet: ' + rawAnswerText;
    session.schema.personal_history = session.schema.personal_history_raw;
  }
  if (field === 'lifestyle_habits') {
    session.schema.personal_history_raw = (session.schema.personal_history_raw ? session.schema.personal_history_raw + '; ' : '') + 'Habits: ' + rawAnswerText;
    session.schema.personal_history = session.schema.personal_history_raw;
  }
}

function mergePastMedicalHistory(schema, pmhValue) {
  if (!pmhValue) return;
  if (!Array.isArray(schema.past_medical_history)) schema.past_medical_history = [];
  const items = Array.isArray(pmhValue) ? pmhValue : [pmhValue];
  for (const item of items) {
    const str = typeof item === 'string' ? item.trim() : (item?.condition || '').trim();
    if (!str || /^(none|no|nil|nothing)/i.test(str)) continue;
    const exists = schema.past_medical_history.some(
      (e) => (e.condition || e).toLowerCase() === str.toLowerCase()
    );
    if (!exists) {
      schema.past_medical_history.push({ condition: str, status: 'active', source: 'conversation' });
    }
  }
}

function mergeExtractedFieldsToSchema(session, extracted) {
  const schema = session.schema;
  if (!schema || !extracted) return;

  if (extracted.chief_complaint) {
    if (!schema.chief_complaint.text) {
      schema.chief_complaint.text = extracted.chief_complaint;
      schema.chief_complaint.text_en = extracted.chief_complaint;
    }
  }
  if (extracted.duration && !schema.chief_complaint.duration) {
    schema.chief_complaint.duration = extracted.duration;
  } else if (extracted.onset && !schema.chief_complaint.duration) {
    schema.chief_complaint.duration = extracted.onset;
  }

  const hpiSource = extracted.hpi && typeof extracted.hpi === 'object' ? { ...extracted, ...extracted.hpi } : extracted;
  for (const field of ['onset', 'location', 'character', 'severity', 'radiation', 'timing', 'associated_symptoms', 'exacerbating_factors', 'relieving_factors']) {
    if (hpiSource[field] && !schema.hpi[field]) {
      schema.hpi[field] = hpiSource[field];
    }
  }
  if (extracted.duration && !schema.hpi.onset) {
    schema.hpi.onset = extracted.duration;
  }

  if (extracted.review_of_systems && typeof extracted.review_of_systems === 'object') {
    for (const [sys, val] of Object.entries(extracted.review_of_systems)) {
      if (val && typeof val === 'string' && !/^(none|no|nil|negative)/i.test(val.trim())) {
        const cur = Array.isArray(schema.review_of_systems[sys]) ? schema.review_of_systems[sys] : [];
        if (!cur.some((x) => x.toLowerCase() === val.trim().toLowerCase())) {
          schema.review_of_systems[sys] = [...cur, val.trim()];
        }
      }
    }
  } else if (extracted.review_of_systems_general) {
    schema.review_of_systems.general = [extracted.review_of_systems_general];
  }

  if (extracted.past_medical_history) {
    schema.past_medical_history_raw = extracted.past_medical_history;
    mergePastMedicalHistory(schema, extracted.past_medical_history);
  }
  if (extracted.past_surgical_history) {
    schema.past_surgical_history_raw = extracted.past_surgical_history;
    if (!Array.isArray(schema.past_surgical_history)) schema.past_surgical_history = [];
    if (!/^(none|no|nil)/i.test(String(extracted.past_surgical_history).trim()) &&
        !schema.past_surgical_history.includes(extracted.past_surgical_history)) {
      schema.past_surgical_history.push(extracted.past_surgical_history);
    }
  }

  if (!schema.drug_allergy_history || typeof schema.drug_allergy_history !== 'object') {
    schema.drug_allergy_history = { current_medications: [], allergies: [] };
  }
  if (Array.isArray(extracted.current_medications)) {
    for (const m of extracted.current_medications) {
      const mName = typeof m === 'string' ? m.trim() : (m?.name || '').trim();
      if (!mName || /^(none|no|nil)/i.test(mName)) continue;
      const exists = schema.drug_allergy_history.current_medications.some(
        (cm) => (cm.name || cm).toLowerCase() === mName.toLowerCase()
      );
      if (!exists) {
        schema.drug_allergy_history.current_medications.push(
          typeof m === 'object' ? { ...m, source: 'conversation' } : { name: mName, source: 'conversation' }
        );
      }
    }
  }
  if (Array.isArray(extracted.allergies)) {
    for (const a of extracted.allergies) {
      const aStr = typeof a === 'string' ? a.trim() : '';
      if (!aStr || /^(none|no|nil|no known)/i.test(aStr)) continue;
      if (!schema.drug_allergy_history.allergies.some((x) => x.toLowerCase() === aStr.toLowerCase())) {
        schema.drug_allergy_history.allergies.push(aStr);
      }
    }
  }
  if (extracted.drug_allergy_history) {
    schema.drug_allergy_history_raw = extracted.drug_allergy_history;
  }

  if (extracted.family_history) {
    schema.family_history_raw = extracted.family_history;
    schema.family_history = extracted.family_history;
  }
  if (extracted.personal_history) {
    schema.personal_history_raw = extracted.personal_history;
    schema.personal_history = extracted.personal_history;
  }

  if (schema.ayushAssessment && extracted.ayush_assessment && typeof extracted.ayush_assessment === 'object') {
    for (const [k, v] of Object.entries(extracted.ayush_assessment)) {
      if (v && schema.ayushAssessment[k] && !schema.ayushAssessment[k].patientReported) {
        schema.ayushAssessment[k].patientReported = v;
      }
    }
  }
}

function writeAnswerToSchema(session, question, value) {
  const { section, field } = question;
  const schema = session.schema;

  if (section === 'chief_complaint') {
    schema.chief_complaint.text = value;
    schema.chief_complaint.text_en = value;
    return;
  }
  if (section === 'hpi') {
    schema.hpi[field] = value;
    if (field === 'onset' && !schema.chief_complaint.duration) {
      schema.chief_complaint.duration = value;
    }
    return;
  }
  if (section === 'review_of_systems') {
    schema.review_of_systems[field] = value && value.toLowerCase() !== 'no' ? [value] : [];
    return;
  }
  schema[`${section}_raw`] = value;
  if (section === 'past_medical_history') mergePastMedicalHistory(schema, value);
  if (section === 'past_surgical_history' && value && !/^(none|no|nil)/i.test(value.trim())) {
    if (!Array.isArray(schema.past_surgical_history)) schema.past_surgical_history = [];
    if (!schema.past_surgical_history.includes(value)) schema.past_surgical_history.push(value);
  }
  if (section === 'family_history') schema.family_history = value;
  if (section === 'personal_history') schema.personal_history = value;
}

/**
 * Awaits full transcript structured extraction and stores all details into session.schema.
 */
async function finalizeSessionSchema(session) {
  session.currentSection = 'done';
  if (session.transcript && session.transcript.length > 0 && typeof llm.extractFullTranscript === 'function') {
    try {
      const extracted = await llm.extractFullTranscript({
        transcript: session.transcript,
        schema: session.schema,
        department: session.department,
      });
      if (extracted) {
        mergeExtractedFieldsToSchema(session, extracted);
      }
    } catch (err) {
      console.warn('[stateMachine] finalizeSessionSchema extraction notice:', err.message);
    }
  }
  return session.schema;
}

module.exports = { firstQuestion, computeNextQuestion, submitAnswer, finalizeSessionSchema, SECTION_ORDER };
