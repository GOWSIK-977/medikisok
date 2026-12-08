"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { loadActiveSession, saveActiveSession, upsertQueueEntry } from "@/lib/registry";
import { finalizeSession, synthesizeSessionTts, updateSessionLanguage } from "@/lib/api";
import RedFlagBanner from "@/components/RedFlagBanner";

const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", bcp47: "en-IN" },
  { code: "hi", label: "हिन्दी", bcp47: "hi-IN" },
  { code: "ta", label: "தமிழ்", bcp47: "ta-IN" },
  { code: "te", label: "తెలుగు", bcp47: "te-IN" },
  { code: "ml", label: "മലയാളം", bcp47: "ml-IN" },
  { code: "kn", label: "ಕನ್ನಡ", bcp47: "kn-IN" },
  { code: "bn", label: "বাংলা", bcp47: "bn-IN" },
  { code: "mr", label: "मराठी", bcp47: "mr-IN" },
];

function getBcp47(langCode = "en") {
  const code = String(langCode || "en").toLowerCase().split("-")[0];
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.bcp47 || "en-IN";
}

function downsampleFloat32To16kPcmBase64(inputBuf, inputRate = 48000) {
  const targetRate = 16000;
  const ratio = Math.max(1, inputRate / targetRate);
  const newLen = Math.floor(inputBuf.length / ratio);
  if (newLen <= 0) return "";
  const out = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const s = Math.max(-1, Math.min(1, inputBuf[Math.floor(i * ratio)]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(out.buffer);
  let bin = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
}

function encodeFloat32PcmToWavBase64(chunks, inputSampleRate = 48000, targetRate = 16000) {
  let totalLen = 0;
  for (let i = 0; i < chunks.length; i++) totalLen += chunks[i].length;
  if (totalLen === 0) return "";

  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    merged.set(chunks[i], offset);
    offset += chunks[i].length;
  }

  const ratio = Math.max(1, inputSampleRate / targetRate);
  const outLen = Math.floor(merged.length / ratio);
  if (outLen < 1600) return ""; // < 0.1s

  const buffer = new ArrayBuffer(44 + outLen * 2);
  const view = new DataView(buffer);
  const writeStr = (pos, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + outLen * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, outLen * 2, true);

  let writeOffset = 44;
  for (let i = 0; i < outLen; i++) {
    const idx = Math.min(merged.length - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, merged[idx]));
    view.setInt16(writeOffset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    writeOffset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let bin = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
}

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
  const [voiceDetected, setVoiceDetected] = useState(false);
  const [voiceHint, setVoiceHint] = useState(null);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [liveMode, setLiveMode] = useState("connecting");
  const [liveAiCaption, setLiveAiCaption] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [dynamicChips, setDynamicChips] = useState(null);
  const [capturedDetails, setCapturedDetails] = useState(null);
  const [showDetailsPanel, setShowDetailsPanel] = useState(false);

  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const micStreamRef = useRef(null);
  const analyserRef = useRef(null);
  const pcmProcessorRef = useRef(null);
  const pcmMuteGainRef = useRef(null);
  const pcmChunksRef = useRef([]);
  const isCapturingPcmRef = useRef(false);
  const hasVoiceActivityRef = useRef(false);
  const vadIntervalRef = useRef(null);
  const vadSilenceTimerRef = useRef(null);
  const noiseFloorRef = useRef(0.005);
  const srBrokenRef = useRef(false);
  const srRestartTimerRef = useRef(null);
  const thinkingWatchdogRef = useRef(null);
  const ttsKeepAliveRef = useRef(null);
  const ttsAudioRef = useRef(null);
  const userManuallyMutedMicRef = useRef(false);
  const startLiveMicrophoneRef = useRef(null);
  const isGeminiLiveRef = useRef(false);
  const geminiTurnDoneRef = useRef(true);
  const liveFinishTimerRef = useRef(null);

  const activeSourcesRef = useRef([]);
  const isAiSpeakingRef = useRef(false);
  const isThinkingRef = useRef(false);
  const nextPlayTimeRef = useRef(0);
  const speechRecRef = useRef(null);
  const speechTimerRef = useRef(null);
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
  const finishListeningAndSendRef = useRef(null);
  const startListeningTurnRef = useRef(null);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (isMuted) {
      if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
      if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (ttsAudioRef.current) {
        try { ttsAudioRef.current.pause(); ttsAudioRef.current = null; } catch (_) {}
      }
      activeUtteranceRef.current = null;
      isAiSpeakingRef.current = false;
      if (!completeRef.current && !isThinkingRef.current) {
        setLiveState("LISTENING");
        startListeningTurnRef.current?.();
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
          setWaveLevel(Math.min(1, Math.max(0.1, rms * 6.0)));
        } else {
          setWaveLevel(0.18 + Math.random() * 0.2);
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
  }, [messages, interimSpeech, voiceDetected, liveState]);

  const stopListeningTurn = useCallback((discardAudio = true) => {
    if (speechTimerRef.current) { clearTimeout(speechTimerRef.current); speechTimerRef.current = null; }
    if (vadSilenceTimerRef.current) { clearTimeout(vadSilenceTimerRef.current); vadSilenceTimerRef.current = null; }
    if (vadIntervalRef.current) { clearInterval(vadIntervalRef.current); vadIntervalRef.current = null; }
    if (srRestartTimerRef.current) { clearTimeout(srRestartTimerRef.current); srRestartTimerRef.current = null; }

    isCapturingPcmRef.current = false;

    if (speechRecRef.current) {
      const rec = speechRecRef.current;
      speechRecRef.current = null;
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch (_) {}
    }

    if (discardAudio) {
      pcmChunksRef.current = [];
      hasVoiceActivityRef.current = false;
      setVoiceDetected(false);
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

  // Resume AudioContext on any pointer/key interaction so VAD & Audio never stay suspended
  useEffect(() => {
    if (typeof window === "undefined") return;
    const wakeAudio = () => {
      if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume().then(() => setNeedsAudioUnlock(false)).catch(() => {});
      } else {
        setNeedsAudioUnlock(false);
      }
    };
    window.addEventListener("pointerdown", wakeAudio, { passive: true });
    window.addEventListener("keydown", wakeAudio, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", wakeAudio);
      window.removeEventListener("keydown", wakeAudio);
    };
  }, []);

  // Gentle short audio chime when mic turns ON automatically for the patient
  const playReadyChime = useCallback(() => {
    try {
      const ctx = ensureAudioContext();
      if (!ctx || ctx.state === "suspended") return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.07); // E5
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch (_) {}
  }, [ensureAudioContext]);

  const interruptPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => { try { src.stop(); src.disconnect(); } catch (_) {} });
    activeSourcesRef.current = [];
    if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
    if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
    if (ttsKeepAliveRef.current) clearInterval(ttsKeepAliveRef.current);
    if (liveFinishTimerRef.current) clearTimeout(liveFinishTimerRef.current);
    if (ttsAudioRef.current) {
      try { ttsAudioRef.current.pause(); ttsAudioRef.current = null; } catch (_) {}
    }
    activeUtteranceRef.current = null;
    isAiSpeakingRef.current = false;
    nextPlayTimeRef.current = 0;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "interrupted" }));
    }
  }, []);

  // Play real-time 24kHz Int16 PCM audio streamed from Gemini Live API
  const playGeminiPcm24k = useCallback((base64Pcm, sampleRate = 24000) => {
    if (typeof window === "undefined" || !base64Pcm || isMutedRef.current) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().then(() => setNeedsAudioUnlock(false)).catch(() => setNeedsAudioUnlock(true));
      if (ctx.state === "suspended") {
        setNeedsAudioUnlock(true);
      }
    }

    try {
      const binStr = atob(base64Pcm);
      const len = binStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
      const int16 = new Int16Array(bytes.buffer);
      if (int16.length === 0) return;

      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 32768.0;
      }

      const audioBuffer = ctx.createBuffer(1, float32.length, sampleRate);
      audioBuffer.getChannelData(0).set(float32);

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);

      const startAt = Math.max(ctx.currentTime + 0.015, nextPlayTimeRef.current);
      nextPlayTimeRef.current = startAt + audioBuffer.duration;

      if (liveFinishTimerRef.current) {
        clearTimeout(liveFinishTimerRef.current);
        liveFinishTimerRef.current = null;
      }

      isAiSpeakingRef.current = true;
      setLiveState("SPEAKING");
      activeSourcesRef.current.push(src);

      src.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
        if (activeSourcesRef.current.length === 0 && geminiTurnDoneRef.current && !completeRef.current) {
          liveFinishTimerRef.current = setTimeout(() => {
            if (activeSourcesRef.current.length === 0 && !completeRef.current) {
              isAiSpeakingRef.current = false;
              nextPlayTimeRef.current = 0;
              if (!userManuallyMutedMicRef.current) {
                setMicEnabled(true);
                micEnabledRef.current = true;
                micStoppedRef.current = false;
              }
              setLiveState("LISTENING");
            }
          }, 260);
        }
      };

      src.start(startAt);
    } catch (err) {
      console.warn("[Gemini PCM playback notice]:", err.message);
    }
  }, [ensureAudioContext]);

  const stopLiveMicrophone = useCallback(() => {
    micStoppedRef.current = true;
    stopListeningTurn(true);
    if (thinkingWatchdogRef.current) { clearTimeout(thinkingWatchdogRef.current); thinkingWatchdogRef.current = null; }
    if (pcmProcessorRef.current) {
      try { pcmProcessorRef.current.disconnect(); } catch (_) {}
      pcmProcessorRef.current = null;
    }
    if (pcmMuteGainRef.current) {
      try { pcmMuteGainRef.current.disconnect(); } catch (_) {}
      pcmMuteGainRef.current = null;
    }
    analyserRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, [stopListeningTurn]);

  const armThinkingWatchdog = useCallback(() => {
    if (thinkingWatchdogRef.current) clearTimeout(thinkingWatchdogRef.current);
    thinkingWatchdogRef.current = setTimeout(() => {
      if (isThinkingRef.current && !completeRef.current) {
        isThinkingRef.current = false;
        setIsTranscribingVoice(false);
        setVoiceHint("Voice response took too long — please speak again or type below.");
        startListeningTurnRef.current?.();
      }
    }, 15000);
  }, []);

  // Commit a user text response into the chatbot conversation and send to backend
  const commitPatientTurn = useCallback((text) => {
    const cleaned = stripAiEcho(text, lastAiTextRef.current);
    const trimmed = (cleaned || text || "").trim();
    if (!trimmed || trimmed.length < 2) {
      lastSpokenTextRef.current = "";
      setInterimSpeech("");
      return;
    }
    ensureAudioContext();
    if (isAiSpeakingRef.current) interruptPlayback();

    if (isGeminiLiveRef.current) {
      lastSpokenTextRef.current = "";
      setInterimSpeech("");
      setVoiceDetected(false);
      setVoiceHint(null);
      const userMsg = {
        id: "usr-" + Date.now(),
        sender: "user",
        text: trimmed,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, userMsg]);
      setLiveState("THINKING");
      armThinkingWatchdog();
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "user_text", text: trimmed }));
      }
      return;
    }

    stopListeningTurn(true);

    isThinkingRef.current = true;
    lastSpokenTextRef.current = "";
    setInterimSpeech("");
    setVoiceDetected(false);
    setVoiceHint(null);
    armThinkingWatchdog();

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
  }, [interruptPlayback, ensureAudioContext, stopListeningTurn, armThinkingWatchdog]);

  // Finish the current listening turn: send SpeechRecognition text if available,
  // otherwise encode recorded 16kHz PCM WAV and send to Gemini STT (works in ALL browsers & languages!)
  const finishListeningTurnAndSend = useCallback(() => {
    if (isAiSpeakingRef.current || isThinkingRef.current || completeRef.current) return;

    const srText = stripAiEcho(lastSpokenTextRef.current, lastAiTextRef.current).trim();
    if (srText.length >= 2) {
      commitPatientTurn(srText);
      return;
    }

    const capturedChunks = pcmChunksRef.current;
    stopListeningTurn(false);
    pcmChunksRef.current = [];
    hasVoiceActivityRef.current = false;
    setVoiceDetected(false);

    if (capturedChunks && capturedChunks.length > 0) {
      const sampleRate = audioCtxRef.current?.sampleRate || 48000;
      const wavBase64 = encodeFloat32PcmToWavBase64(capturedChunks, sampleRate, 16000);
      if (wavBase64 && wavBase64.length > 1000 && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        isThinkingRef.current = true;
        setIsTranscribingVoice(true);
        setVoiceHint(null);
        setLiveState("THINKING");
        armThinkingWatchdog();
        wsRef.current.send(JSON.stringify({
          type: "user_audio",
          mimeType: "audio/wav",
          language: languageRef.current || "en",
          data: wavBase64,
        }));
        return;
      }
    }

    setVoiceHint("Did not hear speech yet — please speak into your microphone.");
    setTimeout(() => startListeningTurnRef.current?.(), 150);
  }, [commitPatientTurn, stopListeningTurn, armThinkingWatchdog]);

  useEffect(() => {
    finishListeningAndSendRef.current = finishListeningTurnAndSend;
  }, [finishListeningTurnAndSend]);

  const startFreshSpeechRecognition = useCallback(() => {
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR || srBrokenRef.current || completeRef.current || micStoppedRef.current || !micEnabledRef.current || isAiSpeakingRef.current || isThinkingRef.current) {
      return;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onresult = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.onend = null;
        speechRecRef.current.abort();
      } catch (_) {}
      speechRecRef.current = null;
    }

    try {
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = getBcp47(languageRef.current);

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

        hasVoiceActivityRef.current = true;
        setVoiceDetected(true);
        setVoiceHint(null);
        setInterimSpeech(cur);
        lastSpokenTextRef.current = cur;

        if (vadSilenceTimerRef.current) clearTimeout(vadSilenceTimerRef.current);
        if (speechTimerRef.current) clearTimeout(speechTimerRef.current);

        const pauseMs = lastIsFinal ? 1900 : 2500;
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
          setError("Microphone permission denied. Please allow microphone access in your browser.");
          return;
        }
        if (e.error === "network" || e.error === "language-not-supported") {
          srBrokenRef.current = true;
        }
      };

      rec.onend = () => {
        if (speechRecRef.current !== rec) return;
        speechRecRef.current = null;
        if (!completeRef.current && !micStoppedRef.current && micEnabledRef.current && !isAiSpeakingRef.current && !isThinkingRef.current) {
          const pending = stripAiEcho(lastSpokenTextRef.current, lastAiTextRef.current).trim();
          if (pending.length >= 2) {
            commitPatientTurn(pending);
          } else if (!srBrokenRef.current) {
            // Restart SpeechRecognition seamlessly after Chrome's ~6s no-speech timeout
            if (srRestartTimerRef.current) clearTimeout(srRestartTimerRef.current);
            srRestartTimerRef.current = setTimeout(() => {
              startFreshSpeechRecognition();
            }, 250);
          }
        }
      };

      speechRecRef.current = rec;
      rec.start();
    } catch (_) {}
  }, [commitPatientTurn]);

  // Start a fresh listening cycle (PCM WAV buffer + adaptive VAD + SpeechRecognition)
  const startListeningTurn = useCallback(() => {
    if (
      typeof window === "undefined" ||
      completeRef.current ||
      micStoppedRef.current ||
      !micEnabledRef.current ||
      isAiSpeakingRef.current ||
      isThinkingRef.current ||
      !micStreamRef.current
    ) {
      return;
    }

    ensureAudioContext();
    stopListeningTurn(true);
    lastSpokenTextRef.current = "";
    hasVoiceActivityRef.current = false;
    pcmChunksRef.current = [];
    isCapturingPcmRef.current = true;
    setInterimSpeech("");
    setVoiceDetected(false);
    setLiveState("LISTENING");
    noiseFloorRef.current = 0.005;

    // 1. Adaptive Voice Activity Detection (sensitive to normal/quiet mics, ignores speaker noise floor)
    if (analyserRef.current) {
      const dataBuf = new Uint8Array(analyserRef.current.fftSize);
      vadIntervalRef.current = setInterval(() => {
        if (!analyserRef.current || isAiSpeakingRef.current || isThinkingRef.current || micStoppedRef.current) return;
        if (audioCtxRef.current?.state === "suspended") {
          audioCtxRef.current.resume().catch(() => {});
        }
        analyserRef.current.getByteTimeDomainData(dataBuf);
        let sumSq = 0;
        for (let i = 0; i < dataBuf.length; i++) {
          const norm = (dataBuf[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataBuf.length);

        // Update noise floor ONLY from quiet samples so speech never raises the threshold
        if (rms < 0.012 && !hasVoiceActivityRef.current) {
          noiseFloorRef.current = noiseFloorRef.current * 0.8 + rms * 0.2;
        }

        const speechThreshold = Math.max(0.0085, Math.min(0.025, noiseFloorRef.current * 2.1));
        if (rms > speechThreshold) {
          if (!hasVoiceActivityRef.current) {
            hasVoiceActivityRef.current = true;
            setVoiceDetected(true);
            setVoiceHint(null);
          }
          if (vadSilenceTimerRef.current) clearTimeout(vadSilenceTimerRef.current);
          // 2.3s natural pause so patient can finish describing symptoms without interruption
          vadSilenceTimerRef.current = setTimeout(() => {
            if (hasVoiceActivityRef.current && !isAiSpeakingRef.current && !isThinkingRef.current) {
              finishListeningAndSendRef.current?.();
            }
          }, 2300);
        }
      }, 90);
    }

    // 2. Fresh browser SpeechRecognition instance (instant live captions when available)
    startFreshSpeechRecognition();
  }, [ensureAudioContext, stopListeningTurn, startFreshSpeechRecognition]);

  useEffect(() => {
    startListeningTurnRef.current = startListeningTurn;
  }, [startListeningTurn]);

  // Speak AI response naturally (browser TTS if native voice exists, Gemini TTS WAV for other languages), then auto-listen!
  const speakAi = useCallback(async (text) => {
    if (typeof window === "undefined") return;
    if (!text || !text.trim()) return;

    const clean = text.replace(/[*_#`~]/g, "").trim();
    if (!clean) return;
    lastAiTextRef.current = clean;

    if (isMutedRef.current) {
      isAiSpeakingRef.current = false;
      isThinkingRef.current = false;
      if (!completeRef.current) {
        setTimeout(() => startListeningTurnRef.current?.(), 200);
      }
      return;
    }

    if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
    if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
    if (ttsKeepAliveRef.current) clearInterval(ttsKeepAliveRef.current);
    if (ttsKeepAliveRef.current) clearInterval(ttsKeepAliveRef.current);
    if (ttsAudioRef.current) {
      try { ttsAudioRef.current.pause(); ttsAudioRef.current = null; } catch (_) {}
    }

    // Pause listening BEFORE speaking so the mic never records AI audio
    stopListeningTurn(true);
    isThinkingRef.current = false;
    isAiSpeakingRef.current = true;
    setLiveState("SPEAKING");

    let finished = false;
    const finishSpeaking = () => {
      if (finished) return;
      finished = true;
      if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
      if (ttsKeepAliveRef.current) clearInterval(ttsKeepAliveRef.current);
      activeUtteranceRef.current = null;
      ttsAudioRef.current = null;
      setTimeout(() => {
        isAiSpeakingRef.current = false;
        lastSpokenTextRef.current = "";
        if (!completeRef.current) {
          // Automatically turn ON mic and speaker for the patient after AI finishes speaking
          if (!userManuallyMutedMicRef.current) {
            setMicEnabled(true);
            micEnabledRef.current = true;
            micStoppedRef.current = false;
          }
          playReadyChime();
          const hasLiveTrack = micStreamRef.current?.getAudioTracks?.().some((t) => t.readyState === "live");
          if (!hasLiveTrack && !userManuallyMutedMicRef.current) {
            startLiveMicrophoneRef.current?.();
          } else {
            startListeningTurnRef.current?.();
          }
        } else {
          setLiveState("DISCONNECTED");
        }
      }, 280);
    };

    const curLang = languageRef.current || "en";
    const targetBcp47 = getBcp47(curLang);
    const langPrefix = targetBcp47.slice(0, 2).toLowerCase();

    const voices = ("speechSynthesis" in window ? window.speechSynthesis.getVoices() : []) || [];
    const matchedVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase() === targetBcp47.toLowerCase()) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix));

    // Use Gemini TTS audio for non-English languages when OS/browser lacks a matching voice
    const shouldUseCloudTts = !("speechSynthesis" in window) || (!matchedVoice && langPrefix !== "en");

    if (shouldUseCloudTts && sessionIdRef.current) {
      try {
        const res = await synthesizeSessionTts(sessionIdRef.current, clean, curLang);
        if (!isAiSpeakingRef.current || isMutedRef.current) return;
        if (res?.audioBase64) {
          const audio = new Audio(`data:${res.mimeType || "audio/wav"};base64,${res.audioBase64}`);
          ttsAudioRef.current = audio;
          audio.onended = finishSpeaking;
          audio.onerror = finishSpeaking;
          ttsSafetyTimerRef.current = setTimeout(finishSpeaking, 24000);
          await audio.play().catch((playErr) => {
            if (playErr?.name === "NotAllowedError") {
              setNeedsAudioUnlock(true);
            }
            finishSpeaking();
          });
          return;
        }
      } catch (err) {
        console.warn("[Gemini TTS fallback notice]:", err.message);
      }
    }

    if (!("speechSynthesis" in window)) {
      finishSpeaking();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      ttsDelayTimerRef.current = setTimeout(() => {
        if (isMutedRef.current || !isAiSpeakingRef.current) {
          finishSpeaking();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(clean);
        activeUtteranceRef.current = utterance;
        utterance.lang = targetBcp47;
        if (matchedVoice) utterance.voice = matchedVoice;
        utterance.rate = 0.96;
        utterance.pitch = 1.0;
        utterance.onstart = () => {
          setNeedsAudioUnlock(false);
          isAiSpeakingRef.current = true;
          setLiveState("SPEAKING");
        };
        utterance.onend = finishSpeaking;
        utterance.onerror = (ev) => {
          if (ev?.error === "not-allowed") {
            setNeedsAudioUnlock(true);
          }
          finishSpeaking();
        };

        // Prevent Chrome's 15-second speechSynthesis pause bug
        ttsKeepAliveRef.current = setInterval(() => {
          if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
            try { window.speechSynthesis.resume(); } catch (_) {}
          }
        }, 4000);

        const estMs = Math.max(4500, Math.min(20000, clean.length * 120));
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
      finishSpeaking();
    }
  }, [stopListeningTurn, playReadyChime]);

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
      if (!micStreamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        micStreamRef.current = stream;
      }
      const ctx = ensureAudioContext();
      if (ctx && micStreamRef.current) {
        if (!analyserRef.current) {
          const src = ctx.createMediaStreamSource(micStreamRef.current);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          analyserRef.current = analyser;

          // Stream live 16kHz PCM directly to Gemini Live OR buffer WAV for standard fallback
          const proc = ctx.createScriptProcessor(4096, 1, 1);
          const muteGain = ctx.createGain();
          muteGain.gain.value = 0;
          proc.onaudioprocess = (e) => {
            if (isAiSpeakingRef.current || micStoppedRef.current || !micEnabledRef.current || completeRef.current) {
              return;
            }
            const chan = e.inputBuffer.getChannelData(0);
            if (isGeminiLiveRef.current) {
              if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                const pcm16Base64 = downsampleFloat32To16kPcmBase64(chan, ctx.sampleRate);
                if (pcm16Base64) {
                  wsRef.current.send(JSON.stringify({ type: "audio_pcm_chunk", data: pcm16Base64 }));
                }
              }
              return;
            }
            if (!isCapturingPcmRef.current || isThinkingRef.current) {
              return;
            }
            pcmChunksRef.current.push(new Float32Array(chan));
            if (pcmChunksRef.current.length > 350) {
              pcmChunksRef.current.shift();
            }
          };
          src.connect(proc);
          proc.connect(muteGain);
          muteGain.connect(ctx.destination);
          pcmProcessorRef.current = proc;
          pcmMuteGainRef.current = muteGain;
        }
      }
      setError(null);
      if (isGeminiLiveRef.current) {
        if (!isAiSpeakingRef.current && !isThinkingRef.current && !completeRef.current) {
          setLiveState("LISTENING");
        }
      } else if (!isAiSpeakingRef.current && !isThinkingRef.current && !completeRef.current) {
        startListeningTurnRef.current?.();
      }
    } catch (err) {
      console.warn("Mic access:", err.message);
      setMicEnabled(false);
      setError("Could not access microphone. Please check browser mic permissions or type below.");
      setLiveState("CONNECTED");
    }
  }, [ensureAudioContext]);

  const toggleMic = useCallback(() => {
    if (micEnabled) {
      userManuallyMutedMicRef.current = true;
      setMicEnabled(false);
      micEnabledRef.current = false;
      stopLiveMicrophone();
      setInterimSpeech("");
    } else {
      userManuallyMutedMicRef.current = false;
      setMicEnabled(true);
      micEnabledRef.current = true;
      startLiveMicrophone();
    }
  }, [micEnabled, stopLiveMicrophone, startLiveMicrophone]);

  useEffect(() => {
    startLiveMicrophoneRef.current = startLiveMicrophone;
  }, [startLiveMicrophone]);

  const handleLanguageSwitch = useCallback((newLang) => {
    setLanguage(newLang);
    languageRef.current = newLang;
    srBrokenRef.current = false;
    saveActiveSession({ language: newLang });
    if (sessionIdRef.current) {
      upsertQueueEntry(sessionIdRef.current, { language: newLang });
      updateSessionLanguage(sessionIdRef.current, newLang).catch(() => {});
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "set_language", language: newLang }));
    }
    if (!isAiSpeakingRef.current && !isThinkingRef.current && !completeRef.current && micEnabledRef.current) {
      startListeningTurnRef.current?.();
    }
  }, []);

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
            ? "வணக்கம்! நான் உங்கள் ஆயுஷ் நல உதவியாளர். சமீபத்தில் உங்களுக்கு ஏற்படும் உடல் உபாதைகள் அல்லது மாற்றங்களை உங்கள் சொந்த வார்த்தைகளில் சொல்லுங்கள்."
            : pLang.startsWith("hi")
            ? "नमस्ते! मैं आपका आयुष स्वास्थ्य सहायक हूँ और आपकी बात ध्यान से सुन रहा हूँ। कृपया बताएं कि हाल ही में आप किस तरह की शारीरिक परेशानी महसूस कर रहे हैं?"
            : "Hello! I am your AYUSH wellness assistant and I am listening. Please describe in your own words what symptoms or discomfort you have been experiencing lately.")
        : (pLang.startsWith("ta")
            ? "வணக்கம்! நான் கவனமாகக் கேட்கிறேன். இன்று உங்களுக்கு என்ன உடல்நலப் பிரச்சினை உள்ளது மற்றும் நீங்கள் எப்படி உணர்கிறீர்கள் என்பதை உங்கள் சொந்த வார்த்தைகளில் சொல்லுங்கள்."
            : pLang.startsWith("hi")
            ? "नमस्ते! मैं आपकी बात ध्यान से सुन रहा हूँ। कृपया अपने शब्दों में बताएं कि आज आपको क्या स्वास्थ्य समस्या या तकलीफ़ है और आप कैसा महसूस कर रहे हैं?"
            : "Hello! I am listening. Please tell me in your own words what health problem or symptoms brought you in today, and how you have been feeling.")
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

    const convoBase = process.env.NEXT_PUBLIC_CONVERSATION_API || `http://${window.location.hostname}:4000`;
    const wsUrl = convoBase.replace(/^http/i, "ws") + `/ws/live/${sId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setLiveState("CONNECTED");
      startLiveMicrophone();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "status" && msg.status === "connected") {
          setError(null);
          if (msg.mode === "gemini_live") {
            isGeminiLiveRef.current = true;
            setLiveMode("gemini_live");
          }
          if (!isAiSpeakingRef.current && !isThinkingRef.current) {
            setLiveState("CONNECTED");
          }
        } else if (msg.type === "live_mode") {
          const isLive = msg.mode === "gemini_live";
          isGeminiLiveRef.current = isLive;
          setLiveMode(msg.mode || "standard");
          if (isLive) {
            stopListeningTurn(true);
            setLiveState(isAiSpeakingRef.current ? "SPEAKING" : "LISTENING");
          } else if (firstQPrompt && !greetingSpokenRef.current) {
            greetingSpokenRef.current = true;
            setTimeout(() => speakAi(firstQPrompt), 300);
          }
        } else if (msg.type === "ai_audio_pcm" && msg.data) {
          if (thinkingWatchdogRef.current) clearTimeout(thinkingWatchdogRef.current);
          isThinkingRef.current = false;
          geminiTurnDoneRef.current = false;
          playGeminiPcm24k(msg.data, msg.sampleRate || 24000);
        } else if (msg.type === "ai_interrupted") {
          activeSourcesRef.current.forEach((src) => { try { src.stop(); src.disconnect(); } catch (_) {} });
          activeSourcesRef.current = [];
          nextPlayTimeRef.current = 0;
          isAiSpeakingRef.current = false;
          setLiveAiCaption("");
          setLiveState("LISTENING");
        } else if (msg.type === "ai_transcript") {
          if (thinkingWatchdogRef.current) clearTimeout(thinkingWatchdogRef.current);
          isThinkingRef.current = false;
          const t = (msg.text || "").trim();
          if (!msg.isFinal) {
            setLiveAiCaption(t);
          } else if (t) {
            setLiveAiCaption("");
            lastAiTextRef.current = t;
            setMessages((prev) => {
              const filtered = prev.length === 1 && prev[0].id === "msg-init" ? [] : prev;
              return [
                ...filtered,
                {
                  id: "ai-" + Date.now(),
                  sender: "ai",
                  text: t,
                  time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                },
              ];
            });
          }
        } else if (msg.type === "captured_details" && msg.summary) {
          setCapturedDetails(msg.summary);
          saveActiveSession({ clinicalSummary: msg.summary });
          upsertQueueEntry(sId, { clinicalHistory: msg.summary, language: languageRef.current || pLang });
        } else if (msg.type === "error") {
          if (thinkingWatchdogRef.current) clearTimeout(thinkingWatchdogRef.current);
          isThinkingRef.current = false;
          setIsTranscribingVoice(false);
          setError(msg.message);
          setLiveState("DISCONNECTED");
        } else if (msg.type === "patient_transcript") {
          if (!msg.isFinal) {
            if (msg.text) {
              setInterimSpeech(msg.text.trim());
              setVoiceDetected(true);
            }
          } else if (msg.text) {
            if (thinkingWatchdogRef.current) clearTimeout(thinkingWatchdogRef.current);
            setIsTranscribingVoice(false);
            setInterimSpeech("");
            setVoiceDetected(false);
            setVoiceHint(null);
            const spokenText = msg.text.trim();
            if (msg.detectedLanguage) {
              languageRef.current = msg.detectedLanguage;
              setLanguage(msg.detectedLanguage);
            }
            setMessages((prev) => [
              ...prev,
              {
                id: "usr-" + Date.now(),
                sender: "user",
                text: spokenText,
                time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              },
            ]);
          }
        } else if (msg.type === "voice_no_speech") {
          if (thinkingWatchdogRef.current) clearTimeout(thinkingWatchdogRef.current);
          isThinkingRef.current = false;
          setIsTranscribingVoice(false);
          setVoiceHint(msg.message || "Could not hear clearly — please speak closer to the mic or type below.");
          if (!completeRef.current && !isAiSpeakingRef.current && !isGeminiLiveRef.current) {
            startListeningTurnRef.current?.();
          }
        } else if (msg.type === "ai_text_chunk" && msg.text) {
          if (thinkingWatchdogRef.current) clearTimeout(thinkingWatchdogRef.current);
          const textTrim = msg.text.trim();
          lastAiTextRef.current = textTrim;
          isThinkingRef.current = false;
          setIsTranscribingVoice(false);
          setVoiceHint(null);
          setLiveState("SPEAKING");

          if (msg.detectedLanguage) {
            languageRef.current = msg.detectedLanguage;
            setLanguage(msg.detectedLanguage);
          }

          if (Array.isArray(msg.suggestedReplies) && msg.suggestedReplies.length > 0) {
            setDynamicChips(msg.suggestedReplies);
          } else {
            setDynamicChips(null);
          }

          if (msg.capturedDetails) {
            setCapturedDetails(msg.capturedDetails);
            saveActiveSession({ clinicalSummary: msg.capturedDetails });
            upsertQueueEntry(sId, { clinicalHistory: msg.capturedDetails, language: msg.detectedLanguage || pLang });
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
          setIsTranscribingVoice(false);
          geminiTurnDoneRef.current = true;
          if (isGeminiLiveRef.current) {
            if (activeSourcesRef.current.length === 0 && !completeRef.current) {
              isAiSpeakingRef.current = false;
              setLiveState("LISTENING");
            }
          } else if (!isAiSpeakingRef.current && !completeRef.current) {
            startListeningTurnRef.current?.();
          }
        } else if (msg.type === "red_flags" && Array.isArray(msg.redFlags)) {
          setRedFlags((prev) => {
            const merged = [...prev, ...msg.redFlags];
            upsertQueueEntry(sId, { redFlags: merged, language: languageRef.current || pLang });
            saveActiveSession({ redFlags: merged });
            return merged;
          });
        } else if (msg.type === "complete") {
          completeRef.current = true;
          isThinkingRef.current = false;
          setIsTranscribingVoice(false);
          setComplete(true);
          stopLiveMicrophone();
          if (msg.summary) {
            setCapturedDetails(msg.summary);
            saveActiveSession({ sessionComplete: true, clinicalSummary: msg.summary });
            upsertQueueEntry(sId, { status: "interview_complete", language: languageRef.current || pLang, clinicalHistory: msg.summary });
          } else {
            saveActiveSession({ sessionComplete: true });
            upsertQueueEntry(sId, { status: "interview_complete", language: languageRef.current || pLang });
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
      if (ttsKeepAliveRef.current) clearInterval(ttsKeepAliveRef.current);
      if (liveFinishTimerRef.current) clearTimeout(liveFinishTimerRef.current);
      if (ttsAudioRef.current) {
        try { ttsAudioRef.current.pause(); ttsAudioRef.current = null; } catch (_) {}
      }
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
    thinking: isTranscribingVoice
      ? (language.startsWith("ta") ? "உங்கள் குரலைப் புரிந்துகொள்கிறது..." : language.startsWith("hi") ? "आपकी आवाज़ समझ रहा है..." : "Understanding your voice...")
      : (language.startsWith("ta") ? "பரிசீலிக்கிறது..." : language.startsWith("hi") ? "विश्लेषण कर रहा है..." : "Doctor is responding..."),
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
          {/* Live Language Switcher */}
          <select
            aria-label="Language"
            value={language}
            onChange={(e) => handleLanguageSwitch(e.target.value)}
            style={{
              padding: "6px 10px",
              borderRadius: 20,
              fontSize: 12.5,
              fontWeight: 600,
              border: "1px solid var(--line)",
              background: "var(--surface)",
              color: "var(--ink)",
              cursor: "pointer",
            }}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                🌐 {l.label}
              </option>
            ))}
          </select>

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

      {needsAudioUnlock && !complete && (
        <div
          style={{
            marginBottom: 14,
            padding: "10px 14px",
            borderRadius: 12,
            background: "#e0f2fe",
            border: "1.5px solid #38bdf8",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 13.5, fontWeight: 600, color: "#0369a1" }}>
            🔊 Browser paused audio playback. Tap to turn on Speaker &amp; Auto-Mic:
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setNeedsAudioUnlock(false);
              setIsMuted(false);
              isMutedRef.current = false;
              setMicEnabled(true);
              micEnabledRef.current = true;
              userManuallyMutedMicRef.current = false;
              ensureAudioContext();
              if (!isGeminiLiveRef.current && lastAiTextRef.current) {
                speakAi(lastAiTextRef.current);
              } else {
                startLiveMicrophone();
              }
            }}
          >
            🔊 Enable Speaker &amp; Mic
          </button>
        </div>
      )}

      {/* GEMINI LIVE ASSISTANT ORB + VOICE CONTROLS */}
      {!complete && (
        <div
          style={{
            background: "linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0f3f46 100%)",
            borderRadius: 18,
            padding: "18px 20px",
            marginBottom: 16,
            color: "#ffffff",
            boxShadow: "0 8px 24px rgba(15, 23, 42, 0.16)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16, flex: 1, minWidth: 240 }}>
            {/* Interactive Glowing Gemini Orb */}
            <button
              type="button"
              onClick={() => {
                ensureAudioContext();
                setNeedsAudioUnlock(false);
                if (liveState === "SPEAKING") {
                  interruptPlayback();
                  if (!isGeminiLiveRef.current && micEnabledRef.current) startListeningTurnRef.current?.();
                  else setLiveState("LISTENING");
                } else {
                  toggleMic();
                }
              }}
              title={liveState === "SPEAKING" ? "Tap to interrupt Gemini & speak" : micEnabled ? "Mic Active (Tap to mute)" : "Tap to turn Mic ON"}
              style={{
                width: 68,
                height: 68,
                borderRadius: "50%",
                border: "2px solid rgba(255,255,255,0.28)",
                cursor: "pointer",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
                background: liveState === "SPEAKING"
                  ? "radial-gradient(circle at 35% 35%, #60a5fa, #2563eb 55%, #7c3aed)"
                  : liveState === "LISTENING"
                  ? "radial-gradient(circle at 35% 35%, #5eead4, #0d9488 55%, #0284c7)"
                  : "radial-gradient(circle at 35% 35%, #c084fc, #7c3aed 65%, #312e81)",
                boxShadow: liveState === "SPEAKING"
                  ? "0 0 28px rgba(96, 165, 250, 0.75)"
                  : liveState === "LISTENING"
                  ? `0 0 ${14 + Math.round(waveLevel * 28)}px rgba(45, 212, 191, 0.75)`
                  : "0 0 18px rgba(168, 85, 247, 0.55)",
                transform: liveState === "LISTENING" ? `scale(${1 + waveLevel * 0.14})` : "scale(1)",
                transition: "transform 0.08s ease, box-shadow 0.12s ease, background 0.25s ease",
              }}
            >
              <span style={{ fontSize: 26, filter: "drop-shadow(0 1px 4px rgba(0,0,0,0.3))" }}>
                {liveState === "SPEAKING" ? "✨" : micEnabled ? "🎙️" : "🔇"}
              </span>
            </button>

            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#5eead4" }}>
                  {liveMode === "gemini_live" ? "✨ Gemini Live Voice" : "🎙️ Voice Assistant"}
                </span>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,0.7)" }}>
                  · {liveState === "SPEAKING"
                      ? "Gemini is speaking (tap orb to interrupt)"
                      : voiceDetected || interimSpeech
                      ? "Listening to you..."
                      : liveState === "LISTENING"
                      ? "Speak naturally anytime"
                      : liveState === "THINKING"
                      ? "Thinking..."
                      : "Connecting..."}
                </span>
              </div>

              {/* Live Streaming Subtitles */}
              <div style={{ fontSize: 14, color: "#f8fafc", lineHeight: 1.4, minHeight: 20 }}>
                {liveAiCaption
                  ? liveAiCaption
                  : interimSpeech
                  ? `“${interimSpeech}...”`
                  : liveState === "SPEAKING"
                  ? (lastAiTextRef.current || "Speaking...")
                  : micEnabled
                  ? "Mic is ON — describe your symptoms freely in your language."
                  : "Mic is muted — tap the orb or mic icon to speak."}
              </div>

              {/* Audio Wave Bars */}
              <div style={{ display: "flex", alignItems: "center", gap: 3, marginTop: 8, height: 18 }}>
                {bars.map((h, i) => (
                  <div
                    key={i}
                    style={{
                      width: 3,
                      borderRadius: 3,
                      height: `${Math.max(4, Math.round(h * 18))}px`,
                      background: liveState === "SPEAKING" ? "#60a5fa" : liveState === "LISTENING" ? "#5eead4" : "#a78bfa",
                      transition: "height 0.08s ease",
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {!isGeminiLiveRef.current && liveState === "LISTENING" && (
            <button
              type="button"
              onClick={() => finishListeningAndSendRef.current?.()}
              style={{
                background: (voiceDetected || interimSpeech) ? "#f59e0b" : "#14b8a6",
                color: "#0f172a",
                border: "none",
                borderRadius: 20,
                padding: "8px 14px",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {(voiceDetected || interimSpeech) ? "✓ Done Speaking" : "🎙️ Send Voice"}
            </button>
          )}
        </div>
      )}

      {voiceHint && !complete && (
        <div style={{ fontSize: 12.5, color: "#92400e", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 10, padding: "7px 12px", marginBottom: 12 }}>
          ℹ️ {voiceHint}
        </div>
      )}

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

              {/* Interim Live Speech Transcript / Voice Activity Preview */}
              {(interimSpeech || (liveState === "LISTENING" && voiceDetected)) && (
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
                      background: "linear-gradient(135deg, rgba(14,124,123,0.82), rgba(10,91,90,0.82))",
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
                    <span>🎙️ {interimSpeech ? `${interimSpeech}...` : "Listening to your voice description..."}</span>
                    <button
                      type="button"
                      onClick={() => finishListeningAndSendRef.current?.()}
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

            {/* Mic Toggle Button (Auto-activates when AI finishes speaking) */}
            <button
              type="button"
              onClick={toggleMic}
              title={
                !micEnabled
                  ? L.micOff
                  : liveState === "LISTENING"
                  ? "Mic ON — Listening to you"
                  : liveState === "SPEAKING"
                  ? "Mic paused while AI speaks"
                  : L.micOn
              }
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                border: micEnabled && liveState === "LISTENING" ? "2px solid #f59e0b" : "none",
                background: !micEnabled
                  ? "var(--paper)"
                  : liveState === "LISTENING"
                  ? "#fef3c7"
                  : "#e2e8f0",
                color: !micEnabled
                  ? "var(--slate)"
                  : liveState === "LISTENING"
                  ? "#d97706"
                  : "#475569",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.15s ease",
                flexShrink: 0,
                animation: micEnabled && liveState === "LISTENING" ? "pulse 1.5s ease-in-out infinite" : "none",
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
              id="send-chat-btn"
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
