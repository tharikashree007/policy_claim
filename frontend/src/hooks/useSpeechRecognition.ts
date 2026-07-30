import { useState, useRef, useCallback, useEffect } from 'react';
import type { Language } from '@/types';

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition: new () => SpeechRecognitionInstance;
  }
  interface SpeechRecognitionInstance extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    start(): void;
    stop(): void;
    abort(): void;
    onstart:  ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
    onend:    ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
    onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionResultEvent) => void) | null;
    onerror:  ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEventInstance) => void) | null;
    onspeechstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
    onspeechend:   ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  }
  interface SpeechRecognitionResultEvent extends Event {
    resultIndex: number;
    results: SpeechRecognitionResultList;
  }
  interface SpeechRecognitionErrorEventInstance extends Event {
    error: string;
    message: string;
  }
}

export type RecognitionStatus = 'idle' | 'requesting' | 'listening' | 'processing' | 'error';

export interface RecognitionError {
  code: string;
  message: string;
}

interface UseSpeechRecognitionOptions {
  language: Language;
  onResult?: (transcript: string, isFinal: boolean) => void;
  onEnd?: (finalTranscript: string) => void;
  onError?: (err: RecognitionError) => void;
  /** Silence duration in ms before auto-stopping. Default: 8000 (8s) */
  silenceTimeoutMs?: number;
}

const LANG_MAP: Record<Language, string> = {
  en: 'en-US',
  ta: 'ta-IN',
};

export function useSpeechRecognition({
  language,
  onResult,
  onEnd,
  onError,
  silenceTimeoutMs = 8000,
}: UseSpeechRecognitionOptions) {
  const [status, setStatus]                     = useState<RecognitionStatus>('idle');
  const [transcript, setTranscript]             = useState('');
  const [error, setError]                       = useState<RecognitionError | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const recognitionRef     = useRef<SpeechRecognitionInstance | null>(null);
  const finalTranscriptRef = useRef('');
  const timerRef           = useRef<ReturnType<typeof setInterval> | null>(null);
  const silenceTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSpeakingRef      = useRef(false);
  const shouldRestartRef   = useRef(false);  // true while user wants mic ON
  const stoppedManuallyRef = useRef(false);  // true when user pressed Stop
  // Prevent onEnd firing twice (once from manual stop, once from onend event)
  const endFiredRef        = useRef(false);

  // Keep callbacks in refs so closures never go stale
  const onResultRef = useRef(onResult);
  const onEndRef    = useRef(onEnd);
  const onErrorRef  = useRef(onError);
  useEffect(() => { onResultRef.current = onResult; }, [onResult]);
  useEffect(() => { onEndRef.current    = onEnd;    }, [onEnd]);
  useEffect(() => { onErrorRef.current  = onError;  }, [onError]);

  const silenceTimeoutRef = useRef(silenceTimeoutMs);
  useEffect(() => { silenceTimeoutRef.current = silenceTimeoutMs; }, [silenceTimeoutMs]);

  const isSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  // ── Timers ────────────────────────────────────────────────────────────────
  function startTimer() {
    setRecordingSeconds(0);
    timerRef.current = setInterval(() => setRecordingSeconds(s => s + 1), 1000);
  }
  function stopTimer() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    setRecordingSeconds(0);
  }
  function clearSilenceTimer() {
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
  }
  function resetSilenceTimer() {
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      if (!isSpeakingRef.current && shouldRestartRef.current) {
        stoppedManuallyRef.current = true;
        shouldRestartRef.current   = false;
        recognitionRef.current?.stop();
      }
    }, silenceTimeoutRef.current);
  }

  // ── Build a fresh recognition instance ───────────────────────────────────
  const buildInstance = useCallback((): SpeechRecognitionInstance | null => {
    if (!isSupported) return null;
    const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    const r = new SR();
    r.lang            = LANG_MAP[language] ?? 'en-US';
    r.continuous      = true;
    r.interimResults  = true;
    r.maxAlternatives = 1;
    return r;
  }, [isSupported, language]);

  // ── Attach handlers ───────────────────────────────────────────────────────
  const attachAndStart = useCallback((r: SpeechRecognitionInstance) => {
    r.onstart = () => {
      setStatus('listening');
      setError(null);
      if (!timerRef.current) startTimer();
      resetSilenceTimer();
    };

    r.onspeechstart = () => {
      isSpeakingRef.current = true;
      clearSilenceTimer();
    };

    r.onspeechend = () => {
      isSpeakingRef.current = false;
      resetSilenceTimer();
    };

    r.onresult = (e: SpeechRecognitionResultEvent) => {
      clearSilenceTimer();
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          finalTranscriptRef.current += t;
          onResultRef.current?.(finalTranscriptRef.current, true);
        } else {
          interim += t;
        }
      }
      const live = finalTranscriptRef.current + interim;
      setTranscript(live);
      if (interim) onResultRef.current?.(live, false);
      if (!isSpeakingRef.current) resetSilenceTimer();
    };

    r.onerror = (e: SpeechRecognitionErrorEventInstance) => {
      if (e.error === 'aborted') return;
      if (e.error === 'no-speech') return; // Chrome fires this on restart — not a real error
      if (e.error === 'not-allowed' || e.error === 'permission-denied') {
        shouldRestartRef.current = false;
        stopTimer();
        clearSilenceTimer();
        const err: RecognitionError = { code: e.error, message: 'Microphone permission denied. Please allow access in browser settings.' };
        setError(err);
        setStatus('error');
        onErrorRef.current?.(err);
        return;
      }
      if (e.error === 'network') return; // transient — let onend handle restart
      const err: RecognitionError = { code: e.error, message: `Speech recognition error: ${e.error}` };
      setError(err);
      setStatus('error');
      onErrorRef.current?.(err);
    };

    r.onend = () => {
      // Restart if user still wants mic on
      if (shouldRestartRef.current && !stoppedManuallyRef.current) {
        const next = buildInstance();
        if (next) {
          recognitionRef.current = next;
          attachAndStart(next);
          try { next.start(); } catch { /* already started */ }
        }
        return;
      }
      // Final end — fire onEnd only once
      stopTimer();
      clearSilenceTimer();
      setStatus('idle');
      if (!endFiredRef.current) {
        endFiredRef.current = true;
        const final = finalTranscriptRef.current;
        onEndRef.current?.(final);
      }
    };

    recognitionRef.current = r;
  }, [buildInstance]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Public API ────────────────────────────────────────────────────────────
  const start = useCallback(async () => {
    if (!isSupported) {
      const err: RecognitionError = { code: 'not-supported', message: 'Speech recognition is not supported. Please use Chrome or Edge.' };
      setError(err); setStatus('error'); onErrorRef.current?.(err);
      return;
    }

    setStatus('requesting');
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      const err: RecognitionError = { code: 'permission-denied', message: 'Microphone permission denied. Please allow access in browser settings.' };
      setError(err); setStatus('error'); onErrorRef.current?.(err);
      return;
    }

    recognitionRef.current?.abort();
    finalTranscriptRef.current = '';
    stoppedManuallyRef.current = false;
    shouldRestartRef.current   = true;
    isSpeakingRef.current      = false;
    endFiredRef.current        = false;
    setTranscript('');
    setError(null);

    const r = buildInstance();
    if (!r) return;
    attachAndStart(r);
    try { r.start(); } catch { /* already started */ }
  }, [isSupported, buildInstance, attachAndStart]);

  const stop = useCallback(() => {
    shouldRestartRef.current   = false;
    stoppedManuallyRef.current = true;
    clearSilenceTimer();
    stopTimer();
    setStatus('idle');
    // Fire onEnd once here; the onend event will be suppressed by endFiredRef
    if (!endFiredRef.current) {
      endFiredRef.current = true;
      const final = finalTranscriptRef.current;
      onEndRef.current?.(final);
    }
    recognitionRef.current?.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const abort = useCallback(() => {
    shouldRestartRef.current   = false;
    stoppedManuallyRef.current = true;
    clearSilenceTimer();
    stopTimer();
    recognitionRef.current?.abort();
    setStatus('idle');
    setTranscript('');
    finalTranscriptRef.current = '';
    endFiredRef.current        = false;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const clearError = useCallback(() => {
    setError(null);
    setStatus('idle');
  }, []);

  // Stop when language changes while listening
  useEffect(() => {
    if (status === 'listening') stop();
  }, [language]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      shouldRestartRef.current = false;
      recognitionRef.current?.abort();
      stopTimer();
      clearSilenceTimer();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    isSupported,
    status,
    isListening: status === 'listening',
    transcript,
    error,
    recordingSeconds,
    start,
    stop,
    abort,
    clearError,
    setTranscript,
  };
}
