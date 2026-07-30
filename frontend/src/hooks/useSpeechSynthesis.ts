import { useState, useRef, useCallback, useEffect } from 'react';
import type { Language } from '@/types';
import type { VoicePreferences } from '@/contexts/VoiceContext';

export type SynthesisStatus = 'idle' | 'playing' | 'paused' | 'error';

interface UseSpeechSynthesisOptions {
  language: Language;
  prefs: VoicePreferences;
  availableVoices: SpeechSynthesisVoice[];
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}

// ── Strip markdown so TTS reads clean text ────────────────────────────────────
function stripMarkdown(text: string): string {
  return text
    .replace(/#{1,6}\s+/g, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
    .replace(/\[(.+?)\]\(.+?\)/g, '$1')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/\n{2,}/g, ' ')
    .replace(/\n/g, ' ')
    .trim();
}

// ── Split text into ≤180-char chunks ─────────────────────────────────────────
// Tamil uses ் ா ி ீ etc. and ends sentences with ।  or just whitespace.
// We split on: Tamil dandas (।), common punctuation, or word boundaries.
function splitIntoChunks(text: string, maxLen = 180): string[] {
  if (text.length <= maxLen) return [text];

  // Try splitting on sentence-ending punctuation (works for both EN and TA)
  // Tamil sentence boundary: ।  or  . or  ! or  ?
  const sentenceRe = /[^.!?।\n]+[.!?।]*/g;
  const sentences  = text.match(sentenceRe) ?? [];

  if (!sentences.length) {
    // Hard-split on word boundaries
    return hardSplit(text, maxLen);
  }

  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;

    if ((current + ' ' + trimmed).trim().length > maxLen && current) {
      chunks.push(current.trim());
      current = trimmed;
    } else {
      current = current ? current + ' ' + trimmed : trimmed;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  // If any chunk is still over the limit, hard-split it
  const result: string[] = [];
  for (const c of chunks) {
    if (c.length > maxLen) {
      result.push(...hardSplit(c, maxLen));
    } else {
      result.push(c);
    }
  }

  return result.length ? result : [text];
}

function hardSplit(text: string, maxLen: number): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxLen && current) {
      chunks.push(current.trim());
      current = w;
    } else {
      current = current ? current + ' ' + w : w;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length ? chunks : [text];
}

// ── Main hook ─────────────────────────────────────────────────────────────────
export function useSpeechSynthesis({
  language,
  prefs,
  availableVoices,
  onStart,
  onEnd,
  onError,
}: UseSpeechSynthesisOptions) {
  const [status, setStatus] = useState<SynthesisStatus>('idle');
  const [error, setError]   = useState<string | null>(null);

  // ── Refs ──────────────────────────────────────────────────────────────────
  const chunksRef         = useRef<string[]>([]);
  const activeRef         = useRef(false);
  const keepAliveRef      = useRef<ReturnType<typeof setInterval> | null>(null);
  const isMountedRef      = useRef(true);

  // Always-current prop mirrors
  const languageRef        = useRef(language);
  const prefsRef           = useRef(prefs);
  const availableVoicesRef = useRef(availableVoices);
  const onStartRef         = useRef(onStart);
  const onEndRef           = useRef(onEnd);
  const onErrorRef         = useRef(onError);

  useEffect(() => { languageRef.current        = language;        }, [language]);
  useEffect(() => { prefsRef.current           = prefs;           }, [prefs]);
  useEffect(() => { availableVoicesRef.current = availableVoices; }, [availableVoices]);
  useEffect(() => { onStartRef.current         = onStart;         }, [onStart]);
  useEffect(() => { onEndRef.current           = onEnd;           }, [onEnd]);
  useEffect(() => { onErrorRef.current         = onError;         }, [onError]);

  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // ── Keep-alive: Chrome freezes TTS after ~15 s ────────────────────────────
  const stopKeepAlive = useCallback(() => {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  }, []);

  const startKeepAlive = useCallback(() => {
    stopKeepAlive();
    keepAliveRef.current = setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10_000);
  }, [stopKeepAlive]);

  // ── Pick best voice for current language ──────────────────────────────────
  // Returns { voice, lang, hasTamilVoice }
  // voice === null means "let browser pick" (still works for English)
  const pickVoice = useCallback((): {
    voice: SpeechSynthesisVoice | null;
    lang: string;
    hasTamilVoice: boolean;
  } => {
    const voices = availableVoicesRef.current;
    const lang   = languageRef.current;
    const pref   = prefsRef.current;

    // 1. User explicitly picked a voice — honour it
    if (pref.preferredVoiceName) {
      const v = voices.find(v => v.name === pref.preferredVoiceName);
      if (v) return { voice: v, lang: v.lang, hasTamilVoice: true };
    }

    if (lang === 'ta') {
      // 2a. Find any Tamil voice (ta-IN, ta, ta-SG, …)
      const tamilVoices = voices.filter(v =>
        v.lang.toLowerCase().startsWith('ta'),
      );
      if (tamilVoices.length) {
        // Prefer local / offline voice (better quality, more reliable)
        const best = tamilVoices.find(v => v.localService) ?? tamilVoices[0];
        return { voice: best, lang: best.lang, hasTamilVoice: true };
      }

      // 2b. No Tamil voice installed
      return { voice: null, lang: 'ta-IN', hasTamilVoice: false };
    }

    // English — prefer en-IN (Indian English) for the context, else en-US
    const enVoices = voices.filter(v => v.lang.toLowerCase().startsWith('en'));
    const enIN     = enVoices.find(v => v.lang.toLowerCase() === 'en-in');
    const enUS     = enVoices.find(v => v.lang.toLowerCase() === 'en-us');
    const best     = enIN ?? enUS ?? enVoices.find(v => v.localService) ?? enVoices[0] ?? null;
    return { voice: best, lang: best?.lang ?? 'en-US', hasTamilVoice: false };
  }, []);

  // ── Core: speak one chunk, chain to next when done ───────────────────────
  // Using a stable ref so the closure always reads the latest state without
  // being a useCallback dependency.
  const speakChunkRef = useRef<(index: number, isFirst: boolean) => void>(
    () => undefined,
  );

  // Rebuild the function on every render so it has fresh refs
  // (the ref means callers always invoke the latest version)
  speakChunkRef.current = (index: number, isFirst: boolean) => {
    if (!activeRef.current || !isMountedRef.current) return;

    const text = chunksRef.current[index];
    if (!text) return;

    const p = prefsRef.current;
    const { voice, lang: voiceLang, hasTamilVoice } = pickVoice();

    // ── Guard: Tamil selected but no Tamil voice installed ────────────────
    // VoicePlayer routes to Google TTS in this case — this path means a
    // preferred voice name was set that no longer exists, or voices changed.
    if (languageRef.current === 'ta' && !hasTamilVoice) {
      if (isFirst) {
        const msg =
          'தமிழ் குரல் கணினியில் இல்லை. Google TTS தானாக பயன்படுத்தப்படும்.';
        setError(msg);
        setStatus('error');
        onErrorRef.current?.(msg);
        activeRef.current = false;
      }
      return;
    }

    const utt   = new SpeechSynthesisUtterance(text);
    utt.lang    = voiceLang;
    utt.rate    = p.rate;
    utt.pitch   = p.pitch;
    utt.volume  = p.volume;
    if (voice) utt.voice = voice;

    // ── Event handlers ────────────────────────────────────────────────────
    utt.onstart = () => {
      if (!isMountedRef.current) return;
      if (isFirst) {
        setStatus('playing');
        setError(null);
        startKeepAlive();
        onStartRef.current?.();
      }
    };

    // Some browsers (especially mobile) never fire onstart — set playing here too
    if (isFirst) {
      // Fallback: mark as playing after a short delay if onstart hasn't fired
      const fallbackTimer = setTimeout(() => {
        if (activeRef.current && isMountedRef.current && status !== 'playing') {
          setStatus('playing');
          setError(null);
          startKeepAlive();
          onStartRef.current?.();
        }
      }, 300);
      // Clear it once onstart fires
      const origOnStart = utt.onstart;
      utt.onstart = (e) => {
        clearTimeout(fallbackTimer);
        origOnStart?.call(utt, e);
      };
    }

    utt.onend = () => {
      if (!isMountedRef.current || !activeRef.current) return;
      const next = index + 1;
      if (next < chunksRef.current.length) {
        // Small delay between chunks avoids Chrome glitches
        setTimeout(() => speakChunkRef.current(next, false), 80);
      } else {
        activeRef.current = false;
        stopKeepAlive();
        setStatus('idle');
        onEndRef.current?.();
      }
    };

    utt.onerror = (e) => {
      if (!isMountedRef.current) return;
      // Ignore self-induced cancellations
      if (e.error === 'interrupted' || e.error === 'canceled') {
        stopKeepAlive();
        if (isMountedRef.current) setStatus('idle');
        return;
      }
      activeRef.current = false;
      stopKeepAlive();

      // "language-unavailable" or "voice-unavailable" → Tamil voice not installed
      const isTamilMissing =
        (e.error === 'language-unavailable' || e.error === 'voice-unavailable') &&
        languageRef.current === 'ta';

      const msg = isTamilMissing
        ? 'தமிழ் குரல் கணினியில் நிறுவப்படவில்லை. ' +
          'Windows: Settings → Time & Language → Speech → Add voices → Tamil (India)'
        : `குரல் பிழை: ${e.error}`;

      setError(msg);
      setStatus('error');
      onErrorRef.current?.(msg);
    };

    utt.onpause  = () => { if (isMountedRef.current) setStatus('paused');  };
    utt.onresume = () => { if (isMountedRef.current) setStatus('playing'); };

    window.speechSynthesis.speak(utt);
  };

  // ── Public: speak(text) ───────────────────────────────────────────────────
  const speak = useCallback((text: string) => {
    if (!isSupported) {
      const msg = 'உலாவி TTS ஆதரிக்கவில்லை. Chrome அல்லது Edge பயன்படுத்தவும்.';
      setError(msg); setStatus('error'); onErrorRef.current?.(msg);
      return;
    }

    const clean = stripMarkdown(text);
    if (!clean.trim()) return;

    // Cancel any existing speech
    activeRef.current = false;
    window.speechSynthesis.cancel();
    stopKeepAlive();

    chunksRef.current = splitIntoChunks(clean);

    // Wait one tick for cancel() to settle, then start
    setTimeout(() => {
      if (!isMountedRef.current) return;
      activeRef.current = true;

      const start = () => speakChunkRef.current(0, true);

      // Wait for voices to load if they haven't yet (first call in Chrome)
      const voices = window.speechSynthesis.getVoices();
      if (voices.length === 0) {
        const prev = window.speechSynthesis.onvoiceschanged;
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.onvoiceschanged = prev ?? null;
          // Update the ref so pickVoice() sees the freshly-loaded voices
          availableVoicesRef.current = window.speechSynthesis.getVoices();
          start();
        };
      } else {
        start();
      }
    }, 50);
  }, [isSupported, stopKeepAlive]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Pause / Resume / Stop ─────────────────────────────────────────────────
  const pause = useCallback(() => {
    if (isSupported && window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setStatus('paused');
    }
  }, [isSupported]);

  const resume = useCallback(() => {
    if (isSupported && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setStatus('playing');
    }
  }, [isSupported]);

  const stop = useCallback(() => {
    if (isSupported) {
      activeRef.current = false;
      window.speechSynthesis.cancel();
      stopKeepAlive();
      setStatus('idle');
      setError(null);
    }
  }, [isSupported, stopKeepAlive]);

  const clearError = useCallback(() => {
    setError(null);
    setStatus('idle');
  }, []);

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeRef.current    = false;
      if (isSupported) window.speechSynthesis.cancel();
      stopKeepAlive();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    isSupported,
    status,
    isPlaying:   status === 'playing',
    isPaused:    status === 'paused',
    error,
    speak,
    pause,
    resume,
    stop,
    clearError,
    selectVoice: () => pickVoice().voice,
  };
}
