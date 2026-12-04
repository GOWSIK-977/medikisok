/**
 * True Gemini Live API WebSocket Proxy for conversation-engine (Person 1)
 * Endpoint: ws://localhost:4000/ws/live/:sessionId
 *
 * Fully supports English, Hindi, and Tamil text streaming for both
 * General Medicine OPD and AYUSH OPD.
 */

const WebSocket = require('ws');
const store = require('../session/sessionStore');
const stateMachine = require('../dialogue/stateMachine');
const qb = require('../dialogue/questionBank');
const { RULES: redFlagRules, matchRule } = require('../dialogue/redFlags');

function setupLiveProxy(wss) {
  wss.on('connection', async (ws, req) => {
    const url = req.url || '';
    const match = url.match(/\/ws\/live\/([^/?#]+)/);
    const sessionId = match ? match[1] : null;

    console.log(`[LIVE PROXY] Client connected for session: ${sessionId}`);

    if (!sessionId) {
      ws.close(1008, 'Session ID required');
      return;
    }

    let session;
    try {
      session = store.getSession(sessionId);
    } catch (err) {
      console.warn(`[LIVE PROXY] Session ${sessionId} not found in store, creating fallback.`);
      session = store.createSession({ name: 'Patient', age: 40, gender: 'unspecified', language: 'en' });
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    const patientLang = session.schema?.patient?.preferred_language || session.language || 'en';
    const isAyush = session.department === 'AYUSH';

    // Ensure session.pendingQuestion is initialized in the patient's language
    if (!session.pendingQuestion) {
      session.pendingQuestion = stateMachine.firstQuestion(session);
    }

    const openingGreeting = session.pendingQuestion?.prompt || (
      isAyush
        ? (patientLang.startsWith('ta')
            ? 'வணக்கம்! நான் உங்கள் ஆயுஷ் ஏஐ மருத்துவ உதவியாளர். சமீபத்தில் உங்களுக்கு என்ன விதமான உடல் உபாதைகள் அல்லது மாற்றங்கள் ஏற்படுகின்றன?'
            : patientLang.startsWith('hi')
            ? 'नमस्ते! मैं आपका आयुष एआई स्वास्थ्य सहायक हूँ। हाल ही में आप किस तरह की शारीरिक परेशानी या स्वास्थ्य समस्या महसूस कर रहे हैं?'
            : 'Hello! I am your AYUSH AI wellness assistant. What current symptoms or physical changes brought you in today?')
        : (patientLang.startsWith('ta')
            ? 'வணக்கம்! நான் உங்கள் ஏஐ மருத்துவ உதவியாளர். இன்று உங்களுக்கு ஏற்பட்டுள்ள முதன்மை உடல்நலப் பிரச்சினை அல்லது அறிகுறிகள் என்ன?'
            : patientLang.startsWith('hi')
            ? 'नमस्ते! मैं आपका एआई मेडिकल सहायक हूँ। आज आपको क्या मुख्य स्वास्थ्य समस्या या लक्षण हैं जिसके लिए आप अस्पताल आए हैं?'
            : 'Hello! I am your AI clinical assistant. What is the main health problem or symptoms that brought you in today?')
    );

    let langInstruction = '';
    if (isAyush) {
      if (patientLang.startsWith('hi')) {
        langInstruction = 'The patient selected Hindi. Speak and respond ONLY in natural, polite Hindi.';
      } else if (patientLang.startsWith('ta')) {
        langInstruction = 'The patient selected Tamil. Speak and respond ONLY in natural, polite Tamil.';
      } else {
        langInstruction = 'The patient selected English. Speak and respond in natural, polite English.';
      }
    } else {
      if (patientLang.startsWith('hi')) {
        langInstruction = 'The patient selected Hindi. Speak and respond ONLY in natural spoken Hindi.';
      } else if (patientLang.startsWith('ta')) {
        langInstruction = 'The patient selected Tamil. Speak and respond ONLY in natural spoken Tamil.';
      } else {
        langInstruction = 'The patient selected English. Speak and respond in natural spoken English.';
      }
    }

    const systemInstructionText = isAyush
      ? `You are the AYUSH Live AI Intake Voice Assistant at an AYUSH hospital outpatient department (OPD).
${langInstruction}
Patient Name: ${session.schema?.patient?.name || 'Patient'}
CRITICAL: Speak directly to the patient in 1 short sentence. NEVER output English meta-commentary or say "as an AI". Never use technical Sanskrit terms.`
      : `You are MediKiosk Live AI Medical Intake Voice Assistant.
${langInstruction}
Patient Name: ${session.schema?.patient?.name || 'Patient'}
CRITICAL: Speak directly to the patient in 1 short sentence. NEVER output English meta-commentary or say "as an AI".`;

    // Connect server-side to Gemini Live API WebSocket endpoint only if explicitly enabled
    let geminiWs = null;
    if (apiKey && process.env.ENABLE_GEMINI_LIVE_AUDIO === 'true') {
      try {
        const geminiWsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${apiKey}`;
        geminiWs = new WebSocket(geminiWsUrl);
        console.log(`[LIVE PROXY] Initiating server-side WebSocket to Gemini Live API...`);
      } catch (err) {
        console.warn('[LIVE PROXY] Gemini Live connection unavailable, falling back to local multi-lingual engine:', err.message);
      }
    }

    let fullPatientTranscript = '';
    let endOfSpeechTime = 0;
    let pcmCountReceived = 0;

    // Send connected status to client immediately
    ws.send(JSON.stringify({ type: 'status', status: 'connected', message: 'MediKiosk Live session active' }));

    // Record the opening greeting in the transcript if not already present.
    // We do NOT re-send it as ai_text_chunk because the frontend already pre-seeds
    // the first question from session.firstQuestion to avoid duplicate chat bubbles.
    const alreadyHasAi = session.transcript.some((t) => t.startsWith('AI:'));
    if (!alreadyHasAi) {
      session.transcript.push(`AI: ${openingGreeting}`);
    }

    if (geminiWs) {
      geminiWs.on('open', () => {
        console.log(`[WEBSOCKET STABILITY] Gemini Live WebSocket OPENED for session ${sessionId}`);

        const setupFrame = {
          setup: {
            model: 'models/gemini-2.5-flash-native-audio-latest',
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: 'Puck',
                  },
                },
              },
            },
            systemInstruction: {
              parts: [{ text: systemInstructionText }],
            },
          },
        };

        geminiWs.send(JSON.stringify(setupFrame));
      });

      geminiWs.on('message', (data) => {
        try {
          const msg = JSON.parse(data.toString());

          // Forward audio PCM to client for smooth voice playback
          if (msg.serverContent?.modelTurn?.parts) {
            for (const part of msg.serverContent.modelTurn.parts) {
              if (part.inlineData && part.inlineData.mimeType?.startsWith('audio/')) {
                ws.send(JSON.stringify({
                  type: 'ai_audio_pcm',
                  data: part.inlineData.data,
                  mimeType: part.inlineData.mimeType,
                  sampleRate: 24000,
                }));
              }
            }
          }

          if (msg.serverContent?.turnComplete) {
            ws.send(JSON.stringify({ type: 'turn_complete' }));
          }

          if (msg.serverContent?.interimInputTranscription) {
            const userInterim = msg.serverContent.interimInputTranscription.text || '';
            ws.send(JSON.stringify({ type: 'patient_transcript', text: userInterim, isFinal: false }));
          }
        } catch (err) {
          console.error('[LIVE PROXY ERROR] Gemini message error:', err.message);
        }
      });

      geminiWs.on('error', (err) => {
        console.warn(`[WEBSOCKET STABILITY NOTICE] Gemini WS notice for session ${sessionId}:`, err.message);
      });

      geminiWs.on('close', (code) => {
        console.log(`[WEBSOCKET STABILITY] Gemini WS closed for session ${sessionId}. Code: ${code}`);
      });
    }

    // Handle incoming messages from browser client
    ws.on('message', async (message) => {
      try {
        const parsed = JSON.parse(message.toString());

        // Interim transcript streaming from client — only echo back if the last
        // transcript entry was a Patient turn (AI is not currently speaking)
        if (parsed.type === 'interim_transcript' && parsed.text) {
          const lastEntry = session.transcript[session.transcript.length - 1] || '';
          const aiIsLastSpeaker = lastEntry.startsWith('AI:');
          if (!aiIsLastSpeaker) {
            ws.send(JSON.stringify({ type: 'patient_transcript', text: parsed.text, isFinal: false }));
          }
        }

        // 16kHz PCM Audio Stream Chunk from Patient Mic
        if (parsed.type === 'audio_pcm_chunk' && parsed.data) {
          pcmCountReceived += 1;
          if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
            geminiWs.send(JSON.stringify({
              realtimeInput: {
                mediaChunks: [
                  {
                    mimeType: 'audio/pcm;rate=16000',
                    data: parsed.data,
                  },
                ],
              },
            }));
          }
        }

        // Patient Text or Finalized Voice Utterance
        if (parsed.type === 'user_text' && parsed.text) {
          endOfSpeechTime = Date.now();
          const textInput = parsed.text.trim();
          console.log(`[PATIENT TURN] Session ${sessionId} [${patientLang}]: "${textInput}"`);

          fullPatientTranscript += ' ' + textInput;

          // Real-time Red-Flag Safety Net
          const lowerText = fullPatientTranscript.toLowerCase();
          const triggeredFlags = [];
          for (const rule of redFlagRules) {
            const matched = matchRule(rule, lowerText);
            if (matched) {
              const alreadyFired = session.schema.red_flags.some((f) => f.flag === rule.id);
              if (!alreadyFired) {
                const flagObj = { flag: rule.id, severity: rule.severity, triggered_by: matched.join(', '), timestamp: new Date().toISOString() };
                session.schema.red_flags.push(flagObj);
                triggeredFlags.push(flagObj);
              }
            }
          }

          if (triggeredFlags.length > 0) {
            console.log(`[SAFETY NET] Triggered Red Flags:`, triggeredFlags.map((f) => f.flag));
            ws.send(JSON.stringify({ type: 'red_flags', redFlags: triggeredFlags }));
          }

          // Advance state machine to compute next question in patient's selected language
          const curQuestion = session.pendingQuestion || { section: isAyush ? 'ayush_intake' : 'chief_complaint', field: 'text' };
          const result = await stateMachine.submitAnswer(session, curQuestion, textInput);
          session.pendingQuestion = result.nextQuestion;

          if (result.redFlags && result.redFlags.length > 0) {
            ws.send(JSON.stringify({ type: 'red_flags', redFlags: result.redFlags }));
          }

          if (result.sessionComplete || !result.nextQuestion) {
            // Await final full-transcript extraction so all details are stored before completion
            await stateMachine.finalizeSessionSchema(session);
            const finalSummary = store.toSummary(session);

            // Intake complete message in patient language
            const closingText = patientLang.startsWith('ta')
              ? 'மிக்க நன்றி! உங்கள் விவரங்கள் வெற்றிகரமாகப் பதிவு செய்யப்பட்டுள்ளன. ஆவணங்களைப் பதிவேற்றத் தொடரலாம்.'
              : patientLang.startsWith('hi')
              ? 'धन्यवाद! आपकी जानकारी सफलतापूर्वक दर्ज कर ली गई है। अब आप अपने दस्तावेज़ अपलोड कर सकते हैं।'
              : 'Thank you! Your clinical details have been recorded and saved successfully. You may now review them and proceed to document upload.';

            session.transcript.push(`AI: ${closingText}`);
            session.currentSection = 'done';
            ws.send(JSON.stringify({ type: 'ai_text_chunk', text: closingText }));
            ws.send(JSON.stringify({ type: 'turn_complete' }));
            ws.send(JSON.stringify({ type: 'complete', summary: finalSummary }));
          } else {
            const nextText = result.nextQuestion.prompt;
            session.transcript.push(`AI: ${nextText}`);

            // Send next adaptive question, contextual quick-reply chips, and live captured schema snapshot
            ws.send(JSON.stringify({
              type: 'ai_text_chunk',
              text: nextText,
              targetField: result.nextQuestion.field || null,
              suggestedReplies: result.nextQuestion.suggestedReplies || [],
              capturedDetails: store.toSummary(session),
            }));
            ws.send(JSON.stringify({ type: 'turn_complete' }));
          }
        }

        // Interrupted by patient
        if (parsed.type === 'interrupted') {
          console.log(`[LIVE PROXY] Patient interrupted in session ${sessionId}`);
        }

        // Finish interview trigger
        if (parsed.type === 'finish_interview') {
          console.log(`[LIVE PROXY] Finish interview received for session ${sessionId}`);
          await stateMachine.finalizeSessionSchema(session);
          const finalSummary = store.toSummary(session);

          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'complete', summary: finalSummary }));
          }
        }
      } catch (err) {
        console.error('[LIVE PROXY ERROR] Message handling error:', err.message);
      }
    });

    ws.on('close', (code) => {
      console.log(`[WEBSOCKET STABILITY] Client WS closed for session ${sessionId}. Code: ${code}`);
      if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
        geminiWs.close();
      }
    });
  });
}

module.exports = { setupLiveProxy };
