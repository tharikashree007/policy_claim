import { useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Loader2, Square } from 'lucide-react';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useVoice } from '@/contexts/VoiceContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';
import type { Language } from '@/types';

interface VoiceRecorderProps {
  onTranscript: (text: string) => void;
  onFinalTranscript: (text: string) => void;
  disabled?: boolean;
  className?: string;
}

export function VoiceRecorder({
  onTranscript,
  onFinalTranscript,
  disabled,
  className,
}: VoiceRecorderProps) {
  const { prefs, isSupported, speakingId } = useVoice();
  const { language, isTamil } = useLanguage();

  // Keep callbacks in refs so recognition closures never go stale
  const onTranscriptRef      = useRef(onTranscript);
  const onFinalTranscriptRef = useRef(onFinalTranscript);
  useEffect(() => { onTranscriptRef.current      = onTranscript;      }, [onTranscript]);
  useEffect(() => { onFinalTranscriptRef.current = onFinalTranscript; }, [onFinalTranscript]);

  // Disable mic while AI is speaking to prevent feedback
  const aiIsSpeaking = speakingId !== null;
  const isDisabled   = disabled || aiIsSpeaking;

  const {
    isListening,
    status,
    error,
    recordingSeconds,
    start,
    stop,
    abort,
    clearError,
  } = useSpeechRecognition({
    language: language as Language,
    // onResult fires for every interim/final result — update the input box live
    onResult: (t) => { onTranscriptRef.current(t); },
    // onEnd fires once when recording fully stops — trigger auto-send if needed
    onEnd:    (t) => { if (t.trim()) onFinalTranscriptRef.current(t); },
    silenceTimeoutMs: 9000,
  });

  // Stop mic if AI starts speaking
  useEffect(() => {
    if (aiIsSpeaking && isListening) abort();
  }, [aiIsSpeaking]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClick = useCallback(() => {
    if (error) { clearError(); return; }
    if (isListening) { stop(); }
    else if (!isDisabled) { start(); }
  }, [isListening, error, isDisabled, start, stop, clearError]);

  // Keyboard shortcut: Alt+M
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey && e.key.toLowerCase() === 'm' && !isDisabled) {
        e.preventDefault();
        handleClick();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [handleClick, isDisabled]);

  if (!isSupported.recognition || !prefs.voiceInputEnabled) return null;

  const isRequesting = status === 'requesting';

  function formatTime(s: number) {
    return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
  }

  const label = error
    ? error.message
    : aiIsSpeaking
    ? (isTamil ? 'AI பேசுகிறது…' : 'AI is speaking…')
    : isListening
    ? (isTamil ? 'நிறுத்த கிளிக் செய்யவும் (Alt+M)' : 'Click to stop (Alt+M)')
    : (isTamil ? 'பேசுங்கள் (Alt+M)' : 'Speak (Alt+M)');

  return (
    <div className={cn('relative flex items-center', className)}>
      {/* Waveform bars while listening */}
      <AnimatePresence>
        {isListening && (
          <motion.div
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 'auto' }}
            exit={{ opacity: 0, width: 0 }}
            className="flex items-end gap-[2px] h-5 mr-1.5 overflow-hidden"
            aria-hidden
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.span
                key={i}
                className="w-[3px] rounded-full bg-rose-500"
                animate={{ height: ['3px', '16px', '5px', '12px', '3px'] }}
                transition={{ duration: 0.7, delay: i * 0.1, repeat: Infinity, ease: 'easeInOut' }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main mic button */}
      <motion.button
        onClick={handleClick}
        disabled={isRequesting || (isDisabled && !isListening)}
        aria-label={isListening ? 'Stop recording' : 'Start recording'}
        aria-pressed={isListening}
        whileTap={{ scale: 0.88 }}
        title={label}
        className={cn(
          'relative flex h-9 w-9 items-center justify-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0',
          isListening
            ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40'
            : error
            ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
            : aiIsSpeaking
            ? 'text-muted-foreground/40 cursor-not-allowed'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        )}
      >
        {/* Pulsing rings while listening */}
        <AnimatePresence>
          {isListening && (
            <>
              {[1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="absolute inset-0 rounded-xl border-2 border-rose-400"
                  initial={{ scale: 1, opacity: 0.5 }}
                  animate={{ scale: 1 + i * 0.4, opacity: 0 }}
                  transition={{ duration: 1.4, delay: i * 0.35, repeat: Infinity, ease: 'easeOut' }}
                />
              ))}
            </>
          )}
        </AnimatePresence>

        {isRequesting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : error ? (
          <MicOff className="h-4 w-4" />
        ) : isListening ? (
          <Square className="h-3.5 w-3.5 fill-current" />
        ) : (
          <Mic className="h-4 w-4" />
        )}
      </motion.button>

      {/* Recording timer badge */}
      <AnimatePresence>
        {isListening && (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-rose-500 px-1.5 py-0.5 text-[9px] font-mono font-bold text-white shadow-sm pointer-events-none"
          >
            ● {formatTime(recordingSeconds)}
          </motion.span>
        )}
      </AnimatePresence>

      {/* "AI is speaking" badge */}
      <AnimatePresence>
        {aiIsSpeaking && !isListening && (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-brand-500 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm pointer-events-none"
          >
            {isTamil ? '🔊 AI பேசுகிறது' : '🔊 Speaking…'}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
