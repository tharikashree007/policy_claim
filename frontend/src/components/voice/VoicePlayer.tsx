import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, Square, Volume2, AlertCircle, X, Loader2 } from 'lucide-react';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import { useTamilTTS } from '@/hooks/useTamilTTS';
import { useVoice } from '@/contexts/VoiceContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';
import type { Language } from '@/types';

interface VoicePlayerProps {
  messageId: string;
  content:   string;
  className?: string;
}

export function VoicePlayer({ messageId, content, className }: VoicePlayerProps) {
  const { prefs, speakingId, setSpeakingId, availableVoices, tamilVoices, isSupported } =
    useVoice();
  const { language, isTamil } = useLanguage();
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const isThisActive = speakingId === messageId;

  // Use Google TTS for Tamil when no system Tamil voice is available
  const useFallbackTTS = isTamil && tamilVoices.length === 0;

  // Keep speakingId in a ref so stale closures can't mismatch
  const speakingIdRef = useRef(speakingId);
  useEffect(() => { speakingIdRef.current = speakingId; }, [speakingId]);

  // ── Web Speech API (English, or Tamil if system voice exists) ─────────────
  const webSpeech = useSpeechSynthesis({
    language: language as Language,
    prefs,
    availableVoices,
    onStart: () => { setSpeakingId(messageId); setVoiceError(null); },
    onEnd:   () => { if (speakingIdRef.current === messageId) setSpeakingId(null); },
    onError: (msg) => {
      if (speakingIdRef.current === messageId) setSpeakingId(null);
      setVoiceError(msg);
    },
  });

  // ── Google Translate TTS (Tamil fallback) ──────────────────────────────────
  const googleTTS = useTamilTTS({
    prefs,
    onStart: () => { setSpeakingId(messageId); setVoiceError(null); },
    onEnd:   () => { if (speakingIdRef.current === messageId) setSpeakingId(null); },
    onError: (msg) => {
      if (speakingIdRef.current === messageId) setSpeakingId(null);
      setVoiceError(msg);
    },
  });

  // Active engine based on language + voice availability
  const engine = useFallbackTTS ? googleTTS : webSpeech;

  const isPlaying  = engine.isPlaying;
  const isPaused   = engine.isPaused;
  const isLoading  = useFallbackTTS
    ? (engine as ReturnType<typeof useTamilTTS>).isLoading
    : false;

  // Sync hook error → local state
  useEffect(() => {
    if (engine.error && isThisActive) setVoiceError(engine.error);
  }, [engine.error, isThisActive]);

  // When another message starts, stop this one
  useEffect(() => {
    if (speakingId !== null && speakingId !== messageId && (isPlaying || isPaused)) {
      engine.stop();
    }
  }, [speakingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePlay = useCallback(() => {
    setVoiceError(null);
    if (isThisActive && isPlaying)  { engine.pause();  return; }
    if (isThisActive && isPaused)   { engine.resume(); return; }
    if (speakingId && speakingId !== messageId) setSpeakingId(null);
    engine.speak(content);
  }, [isThisActive, isPlaying, isPaused, engine, content, speakingId, messageId, setSpeakingId]);

  const handleStop = useCallback(() => {
    engine.stop();
    setSpeakingId(null);
    setVoiceError(null);
  }, [engine, setSpeakingId]);

  if (!isSupported.synthesis || !prefs.voiceOutputEnabled) return null;

  const playLabel = isTamil
    ? (isThisActive && isPlaying ? 'இடைநிறுத்து'
      : isThisActive && isPaused ? 'தொடரவும்'
      : 'கேளுங்கள்')
    : (isThisActive && isPlaying ? 'Pause'
      : isThisActive && isPaused ? 'Resume'
      : 'Listen');

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-center gap-1">
        {/* Waveform while playing */}
        <AnimatePresence>
          {isThisActive && isPlaying && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              className="flex items-end gap-[2px] h-4 overflow-hidden mr-0.5"
              aria-label="Audio playing"
            >
              {[0, 1, 2, 3].map((i) => (
                <motion.span
                  key={i}
                  className="w-[3px] rounded-full bg-brand-500"
                  animate={{ height: ['3px', '14px', '5px', '10px', '3px'] }}
                  transition={{ duration: 0.75, delay: i * 0.15, repeat: Infinity, ease: 'easeInOut' }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Play / Pause / Resume */}
        <button
          onClick={handlePlay}
          aria-label={playLabel}
          className={cn(
            'flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-all',
            voiceError
              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
              : isThisActive
              ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400 hover:bg-brand-500/25'
              : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          {voiceError ? (
            <AlertCircle className="h-3 w-3" />
          ) : isLoading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : isThisActive && isPlaying ? (
            <Pause className="h-3 w-3" />
          ) : isThisActive && isPaused ? (
            <Play className="h-3 w-3" />
          ) : (
            <Volume2 className="h-3 w-3" />
          )}
          <span>
            {voiceError
              ? (isTamil ? 'குரல் பிழை' : 'Voice error')
              : isLoading
              ? (isTamil ? 'ஏற்றுகிறது…' : 'Loading…')
              : playLabel}
          </span>
        </button>

        {/* "via Google TTS" badge when using fallback */}
        {useFallbackTTS && !voiceError && (
          <span className="text-[9px] text-muted-foreground/60 select-none">
            via Google
          </span>
        )}

        {/* Stop button */}
        <AnimatePresence>
          {isThisActive && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={handleStop}
              aria-label={isTamil ? 'நிறுத்து' : 'Stop'}
              title={isTamil ? 'நிறுத்து' : 'Stop'}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
            >
              <Square className="h-3 w-3" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Error message */}
      <AnimatePresence>
        {voiceError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-2.5 py-2 text-[10px] text-amber-700 dark:text-amber-300 max-w-xs"
          >
            <AlertCircle className="h-3 w-3 shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed whitespace-pre-line">{voiceError}</span>
            <button
              onClick={() => setVoiceError(null)}
              className="shrink-0 opacity-60 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="h-3 w-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
