/**
 * useTamilTTS
 *
 * Plays Tamil (or any language) text using a backend-proxied Google TTS.
 * The backend endpoint GET /api/tts?text=...&lang=ta fetches the MP3 from
 * Google server-side (no browser CORS restriction) and returns raw bytes.
 *
 * Flow:
 *  1. Split text into ≤190-char word-boundary chunks.
 *  2. For each chunk: fetch /api/tts → get MP3 blob → play via Audio().
 *  3. Chain chunks sequentially; support pause / resume / stop.
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import type { VoicePreferences } from '@/contexts/VoiceContext';
import { storage } from '@/utils/storage';

export type TTSStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

interface UseTamilTTSOptions {
  prefs:     VoicePreferences;
  onStart?:  () => void;
  onEnd?:    () => void;
  onError?:  (msg: string) => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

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

/** Split on word boundaries into chunks ≤ maxLen chars */
function splitChunks(text: string, maxLen = 190): string[] {
  if (text.length <= maxLen) return [text];

  const words  = text.split(/\s+/);
  const chunks: string[] = [];
  let   cur    = '';

  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length > maxLen && cur) {
      chunks.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) chunks.push(cur);
  return chunks.length ? chunks : [text];
}

/** Build the backend TTS proxy URL */
function ttsUrl(text: string, lang = 'ta'): string {
  const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';
  return `${base}/api/tts?text=${encodeURIComponent(text)}&lang=${lang}`;
}

/** Get the stored JWT token (same as the axios interceptor uses) */
function getToken(): string {
  return storage.get<string>('access_token') ?? '';
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useTamilTTS({ prefs, onStart, onEnd, onError }: UseTamilTTSOptions) {
  const [status, setStatus] = useState<TTSStatus>('idle');
  const [error,  setError]  = useState<string | null>(null);

  const audioRef     = useRef<HTMLAudioElement | null>(null);
  const blobUrlsRef  = useRef<string[]>([]);   // revoke on stop to free memory
  const chunksRef    = useRef<string[]>([]);
  const activeRef    = useRef(false);
  const isMountedRef = useRef(true);

  // Stable prop mirrors
  const prefsRef   = useRef(prefs);
  const onStartRef = useRef(onStart);
  const onEndRef   = useRef(onEnd);
  const onErrorRef = useRef(onError);
  useEffect(() => { prefsRef.current   = prefs;   }, [prefs]);
  useEffect(() => { onStartRef.current = onStart; }, [onStart]);
  useEffect(() => { onEndRef.current   = onEnd;   }, [onEnd]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  // ── Revoke all blob URLs to free memory ──────────────────────────────────
  const revokeBlobUrls = useCallback(() => {
    blobUrlsRef.current.forEach(u => URL.revokeObjectURL(u));
    blobUrlsRef.current = [];
  }, []);

  // ── Tear down the current <audio> element ────────────────────────────────
  const stopAudio = useCallback(() => {
    activeRef.current = false;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current     = null;
    }
    revokeBlobUrls();
  }, [revokeBlobUrls]);

  // ── Fetch one chunk from backend, return a blob URL ──────────────────────
  const fetchChunk = useCallback(async (text: string): Promise<string> => {
    const url     = ttsUrl(text);
    const token   = getToken();

    const resp = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!resp.ok) {
      throw new Error(`TTS proxy returned HTTP ${resp.status}`);
    }

    const blob    = await resp.blob();
    const blobUrl = URL.createObjectURL(blob);
    blobUrlsRef.current.push(blobUrl);
    return blobUrl;
  }, []);

  // ── Play one chunk, chain to the next when done ──────────────────────────
  // Using a ref so the function always has the freshest closure
  const playChunkRef = useRef<(index: number, isFirst: boolean) => void>(() => undefined);

  playChunkRef.current = async (index: number, isFirst: boolean) => {
    if (!activeRef.current || !isMountedRef.current) return;

    const text = chunksRef.current[index]?.trim();
    if (!text) {
      // Empty chunk — skip ahead
      const next = index + 1;
      if (next < chunksRef.current.length) playChunkRef.current(next, isFirst);
      else {
        activeRef.current = false;
        if (isMountedRef.current) setStatus('idle');
        onEndRef.current?.();
      }
      return;
    }

    // Show loading only on first chunk
    if (isFirst && isMountedRef.current) setStatus('loading');

    let blobUrl: string;
    try {
      blobUrl = await fetchChunk(text);
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      activeRef.current = false;
      const msg =
        'தமிழ் TTS சேவையகத்தை அணுக முடியவில்லை. ' +
        'FastAPI பின்னணி இயங்குகிறதா என சரிபார்க்கவும்.';
      setError(msg);
      setStatus('error');
      onErrorRef.current?.(msg);
      return;
    }

    if (!activeRef.current || !isMountedRef.current) {
      URL.revokeObjectURL(blobUrl);
      return;
    }

    const audio         = new Audio(blobUrl);
    audio.volume        = prefsRef.current.volume;
    // HTMLAudioElement.playbackRate: clamp to [0.5, 2.0]
    audio.playbackRate  = Math.min(Math.max(prefsRef.current.rate, 0.5), 2.0);
    audioRef.current    = audio;

    audio.onplay = () => {
      if (!isMountedRef.current) return;
      if (isFirst) {
        setStatus('playing');
        setError(null);
        onStartRef.current?.();
      }
    };

    audio.onended = () => {
      if (!isMountedRef.current || !activeRef.current) return;
      const next = index + 1;
      if (next < chunksRef.current.length) {
        // Small gap between chunks prevents audio glitches
        setTimeout(() => playChunkRef.current(next, false), 80);
      } else {
        activeRef.current = false;
        revokeBlobUrls();
        setStatus('idle');
        onEndRef.current?.();
      }
    };

    audio.onerror = () => {
      if (!isMountedRef.current) return;
      activeRef.current = false;
      const msg = 'தமிழ் ஒலி இயக்கத்தில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.';
      setError(msg);
      setStatus('error');
      onErrorRef.current?.(msg);
    };

    audio.onpause = () => {
      if (isMountedRef.current && activeRef.current) setStatus('paused');
    };

    audio.onplaying = () => {
      if (isMountedRef.current) setStatus('playing');
    };

    try {
      await audio.play();
    } catch (e: unknown) {
      if (!isMountedRef.current) return;
      // Autoplay was blocked — show a friendly message
      const msg =
        'உலாவி தானியங்கு இயக்கத்தை தடுத்தது. ' +
        'பக்கத்தில் ஒரு முறை கிளிக் செய்த பிறகு மீண்டும் முயற்சிக்கவும்.';
      setError(msg);
      setStatus('error');
      onErrorRef.current?.(msg);
      activeRef.current = false;
    }
  };

  // ── Public API ────────────────────────────────────────────────────────────

  const speak = useCallback((text: string) => {
    const clean = stripMarkdown(text).trim();
    if (!clean) return;

    stopAudio();
    chunksRef.current = splitChunks(clean);
    activeRef.current = true;
    setError(null);

    setTimeout(() => {
      if (isMountedRef.current) playChunkRef.current(0, true);
    }, 30);
  }, [stopAudio]); // eslint-disable-line react-hooks/exhaustive-deps

  const pause = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      // status is updated by the onpause handler
    }
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current?.paused && activeRef.current) {
      audioRef.current.play().catch(() => {});
    }
  }, []);

  const stop = useCallback(() => {
    stopAudio();
    setStatus('idle');
    setError(null);
  }, [stopAudio]);

  const clearError = useCallback(() => {
    setError(null);
    setStatus('idle');
  }, []);

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopAudio();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    status,
    isPlaying:  status === 'playing',
    isPaused:   status === 'paused',
    isLoading:  status === 'loading',
    error,
    speak,
    pause,
    resume,
    stop,
    clearError,
  };
}
