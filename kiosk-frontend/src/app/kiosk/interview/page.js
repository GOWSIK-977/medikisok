"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { loadActiveSession, saveActiveSession, upsertQueueEntry } from "@/lib/registry";
import { finalizeSession } from "@/lib/api";
import RedFlagBanner from "@/components/RedFlagBanner";

function stripAiEcho(patientText, lastAiQuestion) {
  if (!patientText) return "";
  if (!lastAiQuestion) return patientText.trim();
  const pNorm = patientText.toLowerCase().replace(/[^a-z0-9\s]/gi, " ").replace(/\s+/g, " ").trim();
  const aiNorm = lastAiQuestion.toLowerCase().replace(/[^a-z0-9\s]/gi, " ").replace(/\s+/g, " ").trim();
  if (!pNorm) return "";
  if (aiNorm.includes(pNorm) || pNorm === aiNorm) return "";
  const aiWords = aiNorm.split(" ");
  const pWords = pNorm.split(" ");
  const origWords = patientText.trim().split(/\s+/);
  let matchCount = 0;
  for (let i = 0; i < Math.min(aiWords.length, pWords.length); i++) {
    if (aiWords[i] === pWords[i]) matchCount++;
    else break;
  }
  if (matchCount >= 3) {
    return origWords.length > matchCount ? origWords.slice(matchCount).join(" ").trim() : "";
  }
  return patientText.trim();
}

const GENERAL_CHIPS = [
  { en: "Severe headache since 2 days", hi: "2 dinon se tej sirdard", ta: "2 natkalaga katumaiyana talaivali" },
  { en: "High fever with chills", hi: "thand ke saath tez bukhar", ta: "kulirutan kutiya athika kaichal" },
  { en: "Chest heaviness and sweating", hi: "seene mein bharipan aur paseena", ta: "nenju param matrum viyarvai" },
  { en: "Stomach pain and nausea", hi: "pet dard aur ji michlana", ta: "vayiru vali matrum kumatal" },
  { en: "Persistent cough and cold", hi: "lagatar khansi aur jukam", ta: "todar irumal matrum sali" },
  { en: "Shortness of breath", hi: "saans lene mein taklif", ta: "mucchuthinral" },
  { en: "Body ache and fatigue", hi: "badan dard aur thakan", ta: "udal vali matrum sorvu" },
  { en: "Started suddenly today", hi: "aaj achanak shuru hua", ta: "inru titirena thonangiyathu" },
  { en: "No previous illnesses", hi: "koi purani bimari nahin", ta: "munthaya noykal illai" },
  { en: "No drug allergies", hi: "dawaaon se koi allergy nahin", ta: "marunthu ovvamai illai" },
];

const AYUSH_CHIPS = [
  { en: "Good appetite and digestion", hi: "achchhi bhukh aur pachan", ta: "nalla pasi matrum serimaanam" },
  { en: "Frequent acidity or gas", hi: "baar-baar acidity ya gas", ta: "atikatati asititi allatu vayu" },
  { en: "Regular bowel movements", hi: "rozana pet theek se saaf", ta: "thinasari malam seerakkazhigirathu" },
  { en: "Constipation tendency", hi: "kabj ki samasya", ta: "malasikkhal" },
  { en: "Sensitive to cold dry skin", hi: "thand zyada lagti hai rukhi tvacha", ta: "kulir athikam ulra carunam" },
  { en: "Feel warm and tend to sweat", hi: "garmi zyada paseena aata hai", ta: "veppam athikam viyarkkum" },
  { en: "Sound sleep feel fresh", hi: "achchhi neend subah tazgi", ta: "azhntha thukam puthunarchi" },
  { en: "Disturbed sleep wake tired", hi: "kachchi neend thakan", ta: "thataipattatukam sorvu" },
  { en: "No major past illness", hi: "koi purani bimari nahin", ta: "munthaya pira noykal illai" },
];

export default function LiveInterviewPage() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState(null);
  const [language, setLanguage] = useState("en");
  const [department, setDepartment] = useState("GENERAL_MEDICINE");
  const [redFlags, setRedFlags] = useState([]);
  const [complete, setComplete] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [error, setError] = useState(null);
  const [liveState, setLiveState] = useState("CONNECTING");
  const [waveLevel, setWaveLevel] = useState(0);

  // Chatbot State
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [interimSpeech, setInterimSpeech] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [dynamicChips, setDynamicChips] = useState(null);
  const [capturedDetails, setCapturedDetails] = useState(null);
  const [showDetailsPanel, setShowDetailsPanel] = useState(false);

  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const micStreamRef = useRef(null);
  const analyserRef = useRef(null);
  const activeSourcesRef = useRef([]);
  const isAiSpeakingRef = useRef(false);
  const isThinkingRef = useRef(false);
  const nextPlayTimeRef = useRef(0);
  const speechRecRef = useRef(null);
  const speechTimerRef = useRef(null);
  const recRestartTimerRef = useRef(null);
  const ttsSafetyTimerRef = useRef(null);
  const ttsDelayTimerRef = useRef(null);
  const activeUtteranceRef = useRef(null);
  const lastSpokenTextRef = useRef("");
  const completeRef = useRef(false);
  const sessionIdRef = useRef(null);
  const micStoppedRef = useRef(false);
  const greetingSpokenRef = useRef(false);
  const lastAiTextRef = useRef("");
  const waveTimerRef = useRef(null);
  const chatBottomRef = useRef(null);
  const isMutedRef = useRef(false);
  const languageRef = useRef("en");
  const micEnabledRef = useRef(true);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (isMuted && typeof window !== "undefined" && "speechSynthesis" in window) {
      if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
      if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
      window.speechSynthesis.cancel();
      activeUtteranceRef.current = null;
      isAiSpeakingRef.current = false;
      if (!completeRef.current && !isThinkingRef.current) {
        setLiveState("LISTENING");
        if (speechRecRef.current && !micStoppedRef.current && micEnabledRef.current) {
          try { speechRecRef.current.start(); } catch (_) {}
        }
      }
    }
  }, [isMuted]);

  // Ensure browser voices are loaded
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
      window.speechSynthesis.getVoices();
    }
  }, []);

  // Real-time microphone RMS wave visualizer timer
  useEffect(() => {
    if (liveState === "LISTENING") {
      const dataBuf = analyserRef.current ? new Uint8Array(analyserRef.current.fftSize) : null;
      waveTimerRef.current = setInterval(() => {
        if (analyserRef.current && dataBuf) {
          analyserRef.current.getByteTimeDomainData(dataBuf);
          let sumSq = 0;
          for (let i = 0; i < dataBuf.length; i++) {
            const norm = (dataBuf[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataBuf.length);
          setWaveLevel(Math.min(1, Math.max(0.12, rms * 5.5)));
        } else {
          setWaveLevel(0.18 + Math.random() * 0.25);
        }
      }, 75);
    } else {
      clearInterval(waveTimerRef.current);
      setWaveLevel(liveState === "SPEAKING" ? 1 : 0);
    }
    return () => clearInterval(waveTimerRef.current);
  }, [liveState]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, interimSpeech, liveState]);

  const resumeSpeechRecognition = useCallback(() => {
    if (completeRef.current || micStoppedRef.current || !micEnabledRef.current || isAiSpeakingRef.current || isThinkingRef.current) {
      return;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.start();
      } catch (_) {}
    }
  }, []);

  // Speak AI responses aloud automatically in patient's selected language, then auto-resume mic
  const speakAi = useCallback((text) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (!text || !text.trim()) return;

    const clean = text.replace(/[*_#`~]/g, "").trim();
    if (!clean) return;
    lastAiTextRef.current = clean;

    if (isMutedRef.current) {
      isAiSpeakingRef.current = false;
      isThinkingRef.current = false;
      if (!completeRef.current) {
        setLiveState("LISTENING");
        setTimeout(resumeSpeechRecognition, 250);
      }
      return;
    }

    try {
      if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
      if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      if (recRestartTimerRef.current) clearTimeout(recRestartTimerRef.current);

      isThinkingRef.current = false;
      isAiSpeakingRef.current = true;
      setLiveState("SPEAKING");

      // Stop mic recognition before speaking so AI voice never echoes into patient turn
      if (speechRecRef.current) {
        try { speechRecRef.current.abort(); } catch (_) {}
      }
      lastSpokenTextRef.current = "";
      setInterimSpeech("");

      window.speechSynthesis.cancel();

      const finishSpeaking = () => {
        if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
        activeUtteranceRef.current = null;
        setTimeout(() => {
          isAiSpeakingRef.current = false;
          lastSpokenTextRef.current = "";
          if (!completeRef.current) {
            setLiveState("LISTENING");
            resumeSpeechRecognition();
          } else {
            setLiveState("DISCONNECTED");
          }
        }, 350);
      };

      // Small 60ms delay after cancel() prevents Chrome from silently dropping the utterance
      ttsDelayTimerRef.current = setTimeout(() => {
        if (isMutedRef.current) {
          finishSpeaking();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(clean);
        activeUtteranceRef.current = utterance;

        const curLang = languageRef.current || "en";
        if (curLang.startsWith("hi")) utterance.lang = "hi-IN";
        else if (curLang.startsWith("ta")) utterance.lang = "ta-IN";
        else utterance.lang = "en-IN";

        const voices = window.speechSynthesis.getVoices() || [];
        if (voices.length > 0) {
          const langPrefix = utterance.lang.slice(0, 2).toLowerCase();
          const match =
            voices.find((v) => v.lang && v.lang.toLowerCase() === utterance.lang.toLowerCase()) ||
            voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix));
          if (match) utterance.voice = match;
        }

        utterance.rate = 0.98;
        utterance.pitch = 1.0;
        utterance.onstart = () => {
          isAiSpeakingRef.current = true;
          setLiveState("SPEAKING");
        };
        utterance.onend = finishSpeaking;
        utterance.onerror = finishSpeaking;

        // Safety timeout in case browser TTS hangs without firing onend
        const estMs = Math.max(4500, Math.min(20000, clean.length * 115));
        ttsSafetyTimerRef.current = setTimeout(() => {
          if (isAiSpeakingRef.current) {
            try { window.speechSynthesis.cancel(); } catch (_) {}
            finishSpeaking();
          }
        }, estMs);

        window.speechSynthesis.speak(utterance);
      }, 60);
    } catch (err) {
      console.warn("[SpeechSynthesis Error]:", err);
      isAiSpeakingRef.current = false;
      if (!completeRef.current) {
        setLiveState("LISTENING");
        resumeSpeechRecognition();
      }
    }
  }, [resumeSpeechRecognition]);

  const interruptPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => { try { src.stop(); src.disconnect(); } catch (_) {} });
    activeSourcesRef.current = [];
    if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
    if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
    activeUtteranceRef.current = null;
    isAiSpeakingRef.current = false;
    nextPlayTimeRef.current = 0;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "interrupted" }));
    }
  }, []);

  const ensureAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") audioCtxRef.current = new AudioCtx();
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }, []);

  const stopLiveMicrophone = useCallback(() => {
    micStoppedRef.current = true;
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    if (recRestartTimerRef.current) clearTimeout(recRestartTimerRef.current);
    if (speechRecRef.current) { try { speechRecRef.current.abort(); } catch (_) {} speechRecRef.current = null; }
    analyserRef.current = null;
    if (micStreamRef.current) { micStreamRef.current.getTracks().forEach((t) => t.stop()); micStreamRef.current = null; }
  }, []);

  // Commit a user response into the chatbot conversation and send to backend
  const commitPatientTurn = useCallback((text) => {
    const cleaned = stripAiEcho(text, lastAiTextRef.current);
    const trimmed = (cleaned || text || "").trim();
    if (!trimmed || trimmed.length < 2) {
      lastSpokenTextRef.current = "";
      setInterimSpeech("");
      return;
    }
    ensureAudioContext();
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    if (recRestartTimerRef.current) clearTimeout(recRestartTimerRef.current);
    if (isAiSpeakingRef.current) interruptPlayback();

    // Pause recognition while AI processes & responds
    isThinkingRef.current = true;
    if (speechRecRef.current) {
      try { speechRecRef.current.abort(); } catch (_) {}
    }

    lastSpokenTextRef.current = "";
    setInterimSpeech("");

    // Add user message to chatbot feed
    const userMsg = {
      id: "usr-" + Date.now(),
      sender: "user",
      text: trimmed,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLiveState("THINKING");

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "user_text", text: trimmed }));
    }
  }, [interruptPlayback, ensureAudioContext]);

  const handleSendText = useCallback(() => {
    if (!inputText.trim()) return;
    const text = inputText.trim();
    setInputText("");
    commitPatientTurn(text);
  }, [inputText, commitPatientTurn]);

  const startLiveMicrophone = useCallback(async () => {
    if (typeof window === "undefined") return;
    micStoppedRef.current = false;
    try {
      if (micStreamRef.current) { micStreamRef.current.getTracks().forEach((t) => t.stop()); micStreamRef.current = null; }
      if (speechRecRef.current) { try { speechRecRef.current.abort(); } catch (_) {} speechRecRef.current = null; }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      micStreamRef.current = stream;
      const ctx = ensureAudioContext();
      if (ctx) {
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        analyserRef.current = analyser;
      }

      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        const rec = new SR();
        rec.continuous = true;
        rec.interimResults = true;
        const curLang = languageRef.current || "en";
        rec.lang = curLang.startsWith("hi") ? "hi-IN" : curLang.startsWith("ta") ? "ta-IN" : "en-IN";

        rec.onresult = (e) => {
          if (isAiSpeakingRef.current || isThinkingRef.current || micStoppedRef.current || completeRef.current) {
            try { rec.abort(); } catch (_) {}
            return;
          }
          let fullUtterance = "";
          let lastIsFinal = false;
          for (let i = 0; i < e.results.length; i++) {
            fullUtterance += e.results[i][0].transcript + " ";
            if (i === e.results.length - 1) lastIsFinal = !!e.results[i].isFinal;
          }
          const raw = fullUtterance.trim();
          if (!raw) return;
          const cur = stripAiEcho(raw, lastAiTextRef.current);
          if (!cur) return;

          setInterimSpeech(cur);
          lastSpokenTextRef.current = cur;
          if (speechTimerRef.current) clearTimeout(speechTimerRef.current);

          const pauseMs = lastIsFinal ? 950 : 1450;
          speechTimerRef.current = setTimeout(() => {
            const pending = stripAiEcho(lastSpokenTextRef.current, lastAiTextRef.current).trim();
            if (pending.length >= 2 && !isAiSpeakingRef.current && !isThinkingRef.current) {
              commitPatientTurn(pending);
            }
          }, pauseMs);
        };

        rec.onerror = (e) => {
          if (e.error === "not-allowed" || e.error === "service-not-allowed") {
            setMicEnabled(false);
            micStoppedRef.current = true;
            return;
          }
        };

        rec.onend = () => {
          if (!completeRef.current && !micStoppedRef.current && micEnabledRef.current && !isAiSpeakingRef.current && !isThinkingRef.current) {
            if (recRestartTimerRef.current) clearTimeout(recRestartTimerRef.current);
            recRestartTimerRef.current = setTimeout(() => {
              if (!completeRef.current && !micStoppedRef.current && micEnabledRef.current && !isAiSpeakingRef.current && !isThinkingRef.current) {
                try { rec.start(); } catch (_) {}
              }
            }, 220);
          }
        };

        speechRecRef.current = rec;
        if (!isAiSpeakingRef.current && !isThinkingRef.current) {
          try { rec.start(); } catch (_) {}
        }
      }
      setError(null);
      if (!isAiSpeakingRef.current && !isThinkingRef.current) {
        setLiveState("LISTENING");
      }
    } catch (err) {
      console.warn("Mic access:", err.message);
      setLiveState("CONNECTED");
    }
  }, [commitPatientTurn, ensureAudioContext]);

  const toggleMic = useCallback(() => {
    if (micEnabled) {
      setMicEnabled(false);
      stopLiveMicrophone();
      setInterimSpeech("");
    } else {
      setMicEnabled(true);
      micEnabledRef.current = true;
      startLiveMicrophone();
    }
  }, [micEnabled, stopLiveMicrophone, startLiveMicrophone]);

  // Initialize session and WebSocket connection
  useEffect(() => {
    const active = loadActiveSession();
    if (!active?.sessionId) {
      router.push("/kiosk/identify");
      return;
    }
    const sId = active.sessionId;
    const pLang = active.language || active.schema?.patient?.preferred_language || "en";
    const dept = active.department || active.schema?.department || "GENERAL_MEDICINE";
    setSessionId(sId);
    sessionIdRef.current = sId;
    languageRef.current = pLang;
    setLanguage(pLang);
    setDepartment(dept);
    setRedFlags(active.redFlags || []);
    if (active.clinicalSummary) {
      setCapturedDetails(active.clinicalSummary);
    }

    const firstQPrompt = active.firstQuestion?.prompt || (
      dept === "AYUSH"
        ? (pLang.startsWith("ta")
            ? "வணக்கம்! நான் உங்கள் ஆயுஷ் ஏஐ மருத்துவ உதவியாளர். உங்களுக்கு தற்போது என்ன விதமான உடல் உபாதைகள் அல்லது அறிகுறிகள் உள்ளன?"
            : pLang.startsWith("hi")
            ? "नमस्ते! मैं आपका आयुष एआई स्वास्थ्य सहायक हूँ। हाल ही में आप किस तरह की शारीरिक परेशानी महसूस कर रहे हैं?"
            : "Hello! I am your AYUSH AI wellness assistant. What current symptoms or health concerns brought you in today?")
        : (pLang.startsWith("ta")
            ? "வணக்கம்! நான் உங்கள் ஏஐ மருத்துவ உதவியாளர். இன்று உங்களுக்கு ஏற்பட்டுள்ள முதன்மை உடல்நலப் பிரச்சினை அல்லது அறிகுறிகள் என்ன?"
            : pLang.startsWith("hi")
            ? "नमस्ते! मैं आपका एआई मेडिकल सहायक हूँ। आज आपको क्या मुख्य स्वास्थ्य समस्या या लक्षण हैं जिसके लिए आप अस्पताल आए हैं?"
            : "Hello! I am your AI clinical assistant. What is the main health problem or symptoms that brought you in today?")
    );

    lastAiTextRef.current = firstQPrompt;

    // Seed initial AI message
    setMessages([
      {
        id: "msg-init",
        sender: "ai",
        text: firstQPrompt,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);

    const wsUrl = `ws://localhost:4000/ws/live/${sId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setLiveState("CONNECTED");
      startLiveMicrophone();
      if (firstQPrompt && !greetingSpokenRef.current) {
        greetingSpokenRef.current = true;
        setTimeout(() => speakAi(firstQPrompt), 550);
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "status" && msg.status === "connected") {
          setError(null);
          if (!isAiSpeakingRef.current && !isThinkingRef.current) {
            setLiveState("CONNECTED");
          }
        } else if (msg.type === "error") {
          isThinkingRef.current = false;
          setError(msg.message);
          setLiveState("DISCONNECTED");
        } else if (msg.type === "ai_text_chunk" && msg.text) {
          const textTrim = msg.text.trim();
          lastAiTextRef.current = textTrim;
          isThinkingRef.current = false;
          setLiveState("SPEAKING");

          if (Array.isArray(msg.suggestedReplies) && msg.suggestedReplies.length > 0) {
            setDynamicChips(msg.suggestedReplies);
          } else {
            setDynamicChips(null);
          }

          if (msg.capturedDetails) {
            setCapturedDetails(msg.capturedDetails);
            saveActiveSession({ clinicalSummary: msg.capturedDetails });
            upsertQueueEntry(sId, { clinicalHistory: msg.capturedDetails, language: pLang });
          }

          // Add AI response to chatbot message stream
          setMessages((prev) => [
            ...prev,
            {
              id: "ai-" + Date.now(),
              sender: "ai",
              text: textTrim,
              time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            },
          ]);

          speakAi(textTrim);
        } else if (msg.type === "turn_complete") {
          isThinkingRef.current = false;
          if (!isAiSpeakingRef.current && !completeRef.current) setLiveState("LISTENING");
        } else if (msg.type === "red_flags" && Array.isArray(msg.redFlags)) {
          setRedFlags((prev) => {
            const merged = [...prev, ...msg.redFlags];
            upsertQueueEntry(sId, { redFlags: merged, language: pLang });
            saveActiveSession({ redFlags: merged });
            return merged;
          });
        } else if (msg.type === "complete") {
          completeRef.current = true;
          isThinkingRef.current = false;
          setComplete(true);
          stopLiveMicrophone();
          if (msg.summary) {
            setCapturedDetails(msg.summary);
            saveActiveSession({ sessionComplete: true, clinicalSummary: msg.summary });
            upsertQueueEntry(sId, { status: "interview_complete", language: pLang, clinicalHistory: msg.summary });
          } else {
            saveActiveSession({ sessionComplete: true });
            upsertQueueEntry(sId, { status: "interview_complete", language: pLang });
          }
          if (!isAiSpeakingRef.current) setLiveState("DISCONNECTED");
        }
      } catch (err) {
        console.error("[WS message error]:", err);
      }
    };

    ws.onerror = () => setLiveState("DISCONNECTED");
    ws.onclose = () => setLiveState("DISCONNECTED");

    return () => {
      if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
      if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      ws.close();
      stopLiveMicrophone();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleFinishInterview = useCallback(async () => {
    if (isFinalizing) return;
    setIsFinalizing(true);
    completeRef.current = true;
    interruptPlayback();
    stopLiveMicrophone();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try { wsRef.current.send(JSON.stringify({ type: "finish_interview" })); } catch (_) {}
    }
    const sId = sessionIdRef.current;
    if (sId) {
      try {
        const finalized = await finalizeSession(sId);
        if (finalized) {
          setCapturedDetails(finalized);
          saveActiveSession({ sessionComplete: true, clinicalSummary: finalized });
          upsertQueueEntry(sId, { status: "interview_complete", clinicalHistory: finalized });
        }
      } catch (err) {
        console.warn("Finalize notice:", err.message);
        saveActiveSession({ sessionComplete: true });
        upsertQueueEntry(sId, { status: "interview_complete" });
      }
    }
    router.push("/kiosk/documents");
  }, [isFinalizing, interruptPlayback, stopLiveMicrophone, router]);

  const isAyush = department === "AYUSH";
  const chips = isAyush ? AYUSH_CHIPS : GENERAL_CHIPS;

  function chipLabel(c) {
    if (language.startsWith("hi") && c.hi) return c.hi;
    if (language.startsWith("ta") && c.ta) return c.ta;
    return c.en;
  }

  const L = {
    step: language.startsWith("ta") ? "படி 4 / 6" : language.startsWith("hi") ? "चरण 4 / 6" : "Step 4 of 6",
    title: isAyush ? "AYUSH AI Clinical Chatbot" : "AI Medical Intake Chatbot",
    subtitle: isAyush
      ? "Talk or type your symptoms. The AI will ask follow-up questions to understand your health."
      : "Talk or type your symptoms. The AI will ask follow-up questions to understand your health.",
    speakNow: language.startsWith("ta") ? "Listening... Speak now" : language.startsWith("hi") ? "सुन रहा है... बोलिए" : "Listening... Speak now",
    aiSpeaking: language.startsWith("ta") ? "AI பேசுகிறது..." : language.startsWith("hi") ? "AI बोल रहा है..." : "AI Speaking...",
    thinking: language.startsWith("ta") ? "பரிசீலிக்கிறது..." : language.startsWith("hi") ? "विश्लेषण कर रहा है..." : "Analyzing your symptoms...",
    connecting: "Connecting...",
    tapAlt: dynamicChips?.length
      ? (language.startsWith("ta") ? "பரிந்துரைக்கப்பட்ட பதில்கள் (Suggested Replies):" : language.startsWith("hi") ? "सुझाए गए उत्तर (Suggested Replies):" : "Suggested quick replies (Tap to send or speak):")
      : (language.startsWith("ta") ? "விரைவு அறிகுறிகள் (Quick Chips):" : language.startsWith("hi") ? "त्वरित लक्षण (Quick Chips):" : "Common symptoms (Tap to send):"),
    placeholder: language.startsWith("ta") ? "உங்கள் உடல்நலப் பிரச்சினையை இங்கே தட்டச்சு செய்யவும்... (Enter அழுத்தவும்)" : language.startsWith("hi") ? "अपनी समस्या या लक्षण यहाँ लिखें... (Enter दबाएं)" : "Type your symptoms or health problem here... (Press Enter to send)",
    doneQ: language.startsWith("hi") ? "क्या विवरण पूरे हो गए?" : language.startsWith("ta") ? "முடிக்க விரும்புகிறீர்களா?" : "Finished sharing details?",
    finishBtn: language.startsWith("hi") ? "समाप्त करें - दस्तावेज़ अपलोड" : language.startsWith("ta") ? "முடிந்தது - ஆவணங்கள்" : "Done - Upload Documents",
    savingBtn: "Saving...",
    completeTitle: "Clinical Intake Complete",
    completeSubtitle: "Your medical history and reported symptoms have been recorded successfully.",
    continueBtn: "Continue to Documents",
    replayAudio: "Listen again",
    voiceOn: "Voice: ON",
    voiceOff: "Voice: OFF",
    micOn: "Mic: ON",
    micOff: "Mic: OFF",
  };

  const stateInfo = {
    CONNECTING:   { label: L.connecting, color: "#64748b", bg: "#f1f5f9", dot: "#94a3b8" },
    CONNECTED:    { label: "Online",     color: "#059669", bg: "#d1fae5", dot: "#10b981" },
    LISTENING:    { label: L.speakNow,   color: "#b45309", bg: "#fef9c3", dot: "#f59e0b" },
    THINKING:     { label: L.thinking,   color: "#7c3aed", bg: "#f3e8ff", dot: "#a855f7" },
    SPEAKING:     { label: L.aiSpeaking, color: "#0369a1", bg: "#e0f2fe", dot: "#38bdf8" },
    INTERRUPTED:  { label: L.speakNow,   color: "#b45309", bg: "#fef9c3", dot: "#f59e0b" },
    DISCONNECTED: { label: "Offline",    color: "#475569", bg: "#f8fafc", dot: "#94a3b8" },
  };
  const si = stateInfo[liveState] || stateInfo.CONNECTING;

  const BAR_COUNT = 20;
  const bars = Array.from({ length: BAR_COUNT }, (_, i) => {
    const center = BAR_COUNT / 2;
    const dist = Math.abs(i - center) / center;
    if (liveState === "LISTENING") return Math.max(0.08, waveLevel * (1 - dist * 0.5) * (0.6 + Math.random() * 0.4));
    if (liveState === "SPEAKING")  return Math.max(0.12, 0.55 + Math.sin(i * 0.85 + Date.now() / 140) * 0.42);
    return 0.06;
  });

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", paddingBottom: 24 }}>
      {/* HEADER SECTION */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <p className="eyebrow" style={{ margin: "0 0 4px 0" }}>{L.step}</p>
          <h1 style={{ fontSize: 26, margin: "0 0 4px 0", display: "flex", alignItems: "center", gap: 10 }}>
            {L.title}
          </h1>
          <p style={{ color: "var(--slate)", fontSize: 13.5, margin: 0 }}>
            {L.subtitle}
          </p>
        </div>

        {/* CONTROLS & STATUS BADGES */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {/* Captured Details Toggle */}
          {capturedDetails && (
            <button
              type="button"
              onClick={() => setShowDetailsPanel((v) => !v)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 12px",
                borderRadius: 20,
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                border: "1px solid var(--teal-border)",
                background: showDetailsPanel ? "var(--teal)" : "var(--teal-tint)",
                color: showDetailsPanel ? "#ffffff" : "var(--teal-dark)",
              }}
            >
              📋 {showDetailsPanel ? "Hide Details" : "Captured Details"}
            </button>
          )}

          {/* Mute Voice Toggle */}
          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            title={isMuted ? "Unmute AI Voice" : "Mute AI Voice"}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 12px",
              borderRadius: 20,
              fontSize: 12.5,
              fontWeight: 600,
              cursor: "pointer",
              border: "1px solid var(--line)",
              background: isMuted ? "#fee2e2" : "var(--surface)",
              color: isMuted ? "#b91c1c" : "var(--ink)",
              transition: "all 0.15s ease",
            }}
          >
            {isMuted ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
            {isMuted ? L.voiceOff : L.voiceOn}
          </button>

          {/* Live Status Pill */}
          <span
            style={{
              background: si.bg,
              color: si.color,
              padding: "6px 14px",
              borderRadius: 20,
              fontSize: 12.5,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 6,
              border: `1px solid ${si.dot}33`,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: si.dot,
                display: "inline-block",
                animation: liveState === "LISTENING" || liveState === "SPEAKING" ? "pulse 1.2s ease-in-out infinite" : "none",
              }}
            />
            {si.label}
          </span>
        </div>
      </div>

      {/* RED FLAG BANNER */}
      {redFlags.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <RedFlagBanner
            tone="amber"
            flags={["Emergency symptom reported! Our clinical staff and triage physician have been immediately alerted."]}
          />
        </div>
      )}

      {/* LIVE CAPTURED DETAILS DRAWER */}
      {showDetailsPanel && capturedDetails && !complete && (
        <div
          style={{
            marginBottom: 16,
            padding: "14px 16px",
            borderRadius: 12,
            background: "#f8fafc",
            border: "1px solid var(--line)",
            fontSize: 13,
          }}
        >
          <div style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 8 }}>
            📋 Live Recorded Clinical Details
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
            {capturedDetails.chief_complaint?.text && (
              <div><strong>Chief Complaint:</strong> {capturedDetails.chief_complaint.text}</div>
            )}
            {(capturedDetails.chief_complaint?.duration || capturedDetails.hpi?.onset) && (
              <div><strong>Onset / Duration:</strong> {capturedDetails.chief_complaint?.duration || capturedDetails.hpi?.onset}</div>
            )}
            {capturedDetails.hpi?.severity && (
              <div><strong>Severity:</strong> {capturedDetails.hpi.severity}</div>
            )}
            {capturedDetails.hpi?.associated_symptoms && (
              <div><strong>Associated:</strong> {capturedDetails.hpi.associated_symptoms}</div>
            )}
            {capturedDetails.past_medical_history?.length > 0 && (
              <div><strong>Medical History:</strong> {capturedDetails.past_medical_history.map((m) => m.condition || m).join(", ")}</div>
            )}
            {capturedDetails.drug_allergy_history?.allergies?.length > 0 && (
              <div><strong>Allergies:</strong> {capturedDetails.drug_allergy_history.allergies.join(", ")}</div>
            )}
          </div>
        </div>
      )}

      {/* WAVE VISUALIZER BAR */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
          height: 38,
          background: isAyush ? "#f0fdf4" : "#f0fdfa",
          borderRadius: 12,
          border: `1px solid ${isAyush ? "#bbf7d0" : "#ccfbf1"}`,
          marginBottom: 16,
          padding: "0 16px",
        }}
      >
        <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--slate)", marginRight: 8 }}>
          {liveState === "SPEAKING" ? "AI Speaking" : liveState === "LISTENING" ? "Listening to patient" : "Voice Assistant"}
        </span>
        {bars.map((h, i) => (
          <div
            key={i}
            style={{
              width: 3.5,
              borderRadius: 3,
              height: `${Math.max(5, Math.round(h * 26))}px`,
              background: liveState === "SPEAKING" ? "#0284c7" : liveState === "LISTENING" ? "#d97706" : liveState === "THINKING" ? "#9333ea" : "#cbd5e1",
              transition: "height 0.08s ease, background 0.2s ease",
            }}
          />
        ))}
      </div>

      {/* CHATBOT MAIN CONVERSATION CONTAINER */}
      {!complete ? (
        <>
          <div
            style={{
              background: "var(--surface)",
              border: "1.5px solid var(--line)",
              borderRadius: 16,
              boxShadow: "0 4px 18px rgba(0,0,0,0.03)",
              display: "flex",
              flexDirection: "column",
              height: "440px",
              marginBottom: 16,
              overflow: "hidden",
            }}
          >
            {/* SCROLLABLE MESSAGE STREAM */}
            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "20px 18px",
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              {messages.map((msg) => {
                const isAi = msg.sender === "ai";
                return (
                  <div
                    key={msg.id}
                    style={{
                      display: "flex",
                      gap: 10,
                      alignItems: "flex-start",
                      alignSelf: isAi ? "flex-start" : "flex-end",
                      maxWidth: "84%",
                    }}
                  >
                    {/* AI Avatar */}
                    {isAi && (
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "50%",
                          background: isAyush ? "#15803d" : "var(--teal)",
                          color: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                        }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 8V4m0 0a2 2 0 1 0-2-2 2 2 0 0 0 2 2zm0 0a2 2 0 1 1 2-2 2 2 0 0 1-2 2z" />
                          <rect x="4" y="8" width="16" height="12" rx="2" />
                          <path d="M9 13v2m6-2v2" />
                        </svg>
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div
                      style={{
                        background: isAi
                          ? isAyush ? "#f0fdf4" : "var(--paper)"
                          : "linear-gradient(135deg, var(--teal), var(--teal-dark))",
                        color: isAi ? "var(--ink)" : "#ffffff",
                        border: isAi ? (isAyush ? "1px solid #bbf7d0" : "1px solid var(--line)") : "none",
                        borderRadius: isAi ? "4px 18px 18px 18px" : "18px 4px 18px 18px",
                        padding: "13px 16px",
                        boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                        fontSize: 15,
                        lineHeight: 1.55,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 4 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: isAi ? "var(--slate)" : "rgba(255,255,255,0.8)" }}>
                          {isAi ? (isAyush ? "AYUSH Assistant" : "MediKiosk Assistant") : "You (Patient)"}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {msg.time && (
                            <span style={{ fontSize: 10.5, color: isAi ? "var(--slate-soft)" : "rgba(255,255,255,0.7)" }}>
                              {msg.time}
                            </span>
                          )}
                          {/* Audio Replay Button for AI speech */}
                          {isAi && (
                            <button
                              type="button"
                              onClick={() => speakAi(msg.text)}
                              title={L.replayAudio}
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                color: "var(--teal)",
                                padding: 2,
                                display: "flex",
                                alignItems: "center",
                              }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </div>

                      <div style={{ wordBreak: "break-word", fontWeight: isAi ? 500 : 400 }}>
                        {msg.text}
                      </div>
                    </div>

                    {/* Patient Avatar */}
                    {!isAi && (
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "50%",
                          background: "#0284c7",
                          color: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                        }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Interim Live Speech Transcript Preview */}
              {interimSpeech && (
                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "center",
                    alignSelf: "flex-end",
                    maxWidth: "84%",
                  }}
                >
                  <div
                    style={{
                      background: "linear-gradient(135deg, rgba(14,124,123,0.75), rgba(10,91,90,0.75))",
                      color: "#ffffff",
                      borderRadius: "18px 4px 18px 18px",
                      padding: "10px 15px",
                      fontSize: 14.5,
                      fontStyle: "italic",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <span>🎙️ {interimSpeech}...</span>
                    <button
                      type="button"
                      onClick={() => commitPatientTurn(interimSpeech)}
                      style={{
                        background: "rgba(255,255,255,0.22)",
                        color: "#fff",
                        border: "1px solid rgba(255,255,255,0.4)",
                        borderRadius: 12,
                        padding: "3px 10px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        fontStyle: "normal",
                        cursor: "pointer",
                      }}
                    >
                      Send now ➔
                    </button>
                  </div>
                </div>
              )}

              {/* AI Thinking Animation */}
              {liveState === "THINKING" && (
                <div style={{ display: "flex", gap: 10, alignItems: "center", alignSelf: "flex-start" }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      background: isAyush ? "#15803d" : "var(--teal)",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="4" y="8" width="16" height="12" rx="2" />
                      <path d="M9 13v2m6-2v2" />
                    </svg>
                  </div>
                  <div
                    style={{
                      background: "var(--paper)",
                      border: "1px solid var(--line)",
                      borderRadius: "4px 18px 18px 18px",
                      padding: "10px 16px",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <span style={{ fontSize: 13, color: "var(--slate)", fontWeight: 500, marginRight: 4 }}>
                      {L.thinking}
                    </span>
                    <span className="dot" style={{ animation: "bounce 1.4s infinite 0s" }} />
                    <span className="dot" style={{ animation: "bounce 1.4s infinite 0.2s" }} />
                    <span className="dot" style={{ animation: "bounce 1.4s infinite 0.4s" }} />
                  </div>
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>
          </div>

          {/* ADAPTIVE / QUICK SYMPTOM CHIPS */}
          <div
            style={{
              marginBottom: 16,
              background: "var(--surface)",
              borderRadius: 12,
              border: "1px solid var(--line)",
              padding: "10px 14px",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--slate)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <span>💡</span>
              {L.tapAlt}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {dynamicChips?.length
                ? dynamicChips.map((chipText, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => commitPatientTurn(chipText)}
                      style={{
                        background: isAyush ? "#f0fdf4" : "var(--teal-tint)",
                        border: isAyush ? "1px solid #86efac" : "1px solid var(--teal-border)",
                        color: isAyush ? "#065f46" : "var(--teal-dark)",
                        borderRadius: 18,
                        padding: "6px 13px",
                        fontSize: 12.5,
                        cursor: "pointer",
                        fontWeight: 600,
                        transition: "all 0.12s ease",
                      }}
                    >
                      {chipText}
                    </button>
                  ))
                : chips.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => commitPatientTurn(chipLabel(chip))}
                      style={{
                        background: isAyush ? "#f0fdf4" : "var(--paper)",
                        border: isAyush ? "1px solid #86efac" : "1px solid var(--line)",
                        color: isAyush ? "#065f46" : "var(--ink)",
                        borderRadius: 18,
                        padding: "5px 12px",
                        fontSize: 12,
                        cursor: "pointer",
                        fontWeight: 500,
                        transition: "all 0.12s ease",
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--teal)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = isAyush ? "#86efac" : "var(--line)"; }}
                    >
                      {chipLabel(chip)}
                    </button>
                  ))}
            </div>
          </div>

          {/* CHAT INPUT BAR: TEXT INPUT + MIC TOGGLE + SEND BUTTON */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "var(--surface)",
              border: "1.5px solid var(--line)",
              borderRadius: 30,
              padding: "6px 8px 6px 16px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
              marginBottom: 20,
            }}
          >
            {/* Input Field */}
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSendText();
                }
              }}
              placeholder={L.placeholder}
              style={{
                flex: 1,
                border: "none",
                outline: "none",
                background: "transparent",
                fontSize: 15,
                color: "var(--ink)",
                padding: "8px 0",
              }}
            />

            {/* Mic Toggle Button */}
            <button
              type="button"
              onClick={toggleMic}
              title={micEnabled ? L.micOn : L.micOff}
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                border: "none",
                background: micEnabled ? "#fef3c7" : "var(--paper)",
                color: micEnabled ? "#d97706" : "var(--slate)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.15s ease",
                flexShrink: 0,
              }}
            >
              {micEnabled ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="23" />
                  <line x1="8" y1="23" x2="16" y2="23" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="1" y1="1" x2="23" y2="23" />
                  <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
                  <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
                  <line x1="12" y1="19" x2="12" y2="23" />
                  <line x1="8" y1="23" x2="16" y2="23" />
                </svg>
              )}
            </button>

            {/* Send Button */}
            <button
              type="button"
              onClick={handleSendText}
              disabled={!inputText.trim()}
              title="Send Message"
              style={{
                width: 42,
                height: 42,
                borderRadius: "50%",
                border: "none",
                background: inputText.trim() ? "var(--teal)" : "#e2e8f0",
                color: inputText.trim() ? "#ffffff" : "#94a3b8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: inputText.trim() ? "pointer" : "default",
                transition: "all 0.15s ease",
                flexShrink: 0,
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>

          {error && <div className="banner banner-red" style={{ marginBottom: 14 }}>{error}</div>}

          {/* BOTTOM ACTIONS BAR */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingTop: 16,
              borderTop: "1px solid var(--line)",
            }}
          >
            <span style={{ fontSize: 13.5, color: "var(--slate)" }}>{L.doneQ}</span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleFinishInterview}
              disabled={isFinalizing}
              style={{ padding: "12px 24px", fontSize: 15, fontWeight: 600 }}
            >
              {isFinalizing ? L.savingBtn : L.finishBtn}
            </button>
          </div>
        </>
      ) : (
        /* INTAKE COMPLETE CARD + STORED DETAILS SUMMARY */
        <div
          className="card"
          style={{
            background: "linear-gradient(135deg,#f0fdf4,#dcfce7)",
            border: "1.5px solid #86efac",
            borderRadius: 16,
            padding: "32px 28px",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <div style={{ fontSize: 48, marginBottom: 8 }}>✓</div>
            <p style={{ fontWeight: 700, fontSize: 22, marginBottom: 6, color: "#14532d" }}>
              {L.completeTitle}
            </p>
            <p style={{ color: "var(--slate)", margin: 0, fontSize: 15 }}>
              {L.completeSubtitle}
            </p>
          </div>

          {capturedDetails && (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #bbf7d0",
                borderRadius: 12,
                padding: "18px 20px",
                marginBottom: 22,
                textAlign: "left",
                fontSize: 13.5,
                lineHeight: 1.6,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "#15803d", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 10 }}>
                📋 Stored Patient Clinical Details
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                <div><strong>Patient:</strong> {capturedDetails.patient?.name || "Patient"} ({capturedDetails.patient?.age || "—"} yrs)</div>
                <div><strong>Chief Complaint:</strong> {capturedDetails.chief_complaint?.text || "Recorded"}</div>
                {(capturedDetails.chief_complaint?.duration || capturedDetails.hpi?.onset) && (
                  <div><strong>Onset / Duration:</strong> {capturedDetails.chief_complaint?.duration || capturedDetails.hpi?.onset}</div>
                )}
                {capturedDetails.hpi?.severity && (
                  <div><strong>Severity:</strong> {capturedDetails.hpi.severity}</div>
                )}
                {capturedDetails.hpi?.location && (
                  <div><strong>Location:</strong> {capturedDetails.hpi.location}</div>
                )}
                {capturedDetails.hpi?.character && (
                  <div><strong>Character:</strong> {capturedDetails.hpi.character}</div>
                )}
                {capturedDetails.hpi?.associated_symptoms && (
                  <div><strong>Associated Symptoms:</strong> {capturedDetails.hpi.associated_symptoms}</div>
                )}
                {capturedDetails.hpi?.exacerbating_factors && (
                  <div><strong>Worsening Factors:</strong> {capturedDetails.hpi.exacerbating_factors}</div>
                )}
                {capturedDetails.hpi?.relieving_factors && (
                  <div><strong>Relieving Factors:</strong> {capturedDetails.hpi.relieving_factors}</div>
                )}
                {capturedDetails.past_medical_history?.length > 0 && (
                  <div><strong>Past Conditions:</strong> {capturedDetails.past_medical_history.map((m) => m.condition || m).join(", ")}</div>
                )}
                {capturedDetails.drug_allergy_history?.current_medications?.length > 0 && (
                  <div><strong>Medications:</strong> {capturedDetails.drug_allergy_history.current_medications.map((m) => m.name || m).join(", ")}</div>
                )}
                {capturedDetails.drug_allergy_history?.allergies?.length > 0 && (
                  <div><strong>Allergies:</strong> {capturedDetails.drug_allergy_history.allergies.join(", ")}</div>
                )}
              </div>
              {capturedDetails.ayushAssessment && (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #dcfce7" }}>
                  <strong style={{ color: "#15803d" }}>AYUSH Observations Recorded:</strong>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 6, marginTop: 6 }}>
                    {Object.entries(capturedDetails.ayushAssessment)
                      .filter(([, v]) => v?.patientReported)
                      .map(([k, v]) => (
                        <div key={k}>
                          <span style={{ textTransform: "capitalize", fontWeight: 600 }}>{k.replace(/_/g, " ")}:</span> {v.patientReported}
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            className="btn btn-primary"
            style={{ width: "100%", padding: "14px", fontSize: 16, fontWeight: 600 }}
            disabled={isFinalizing}
            onClick={handleFinishInterview}
          >
            {isFinalizing ? L.savingBtn : L.continueBtn}
          </button>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.5; transform: scale(1.4); }
        }
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); opacity: 0.3; }
          40%           { transform: scale(1); opacity: 1; }
        }
        .dot {
          display: inline-block;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #7c3aed;
        }
      `}</style>
    </div>
  );
}
