import React, {
  createContext, useContext, useState, useEffect,
  useCallback, useMemo,
} from 'react';
import { storage } from '@/utils/storage';

// ── Voice preferences (persisted) ────────────────────────────────────────────
export interface VoicePreferences {
  voiceOutputEnabled: boolean;
  voiceInputEnabled:  boolean;
  autoSendOnSilence:  boolean;
  rate:               number;  // 0.5 – 2.0
  pitch:              number;  // 0.0 – 2.0
  volume:             number;  // 0.0 – 1.0
  preferredVoiceName: string;  // SpeechSynthesisVoice.name
}

const DEFAULT_PREFS: VoicePreferences = {
  voiceOutputEnabled: true,
  voiceInputEnabled:  true,
  autoSendOnSilence:  false,
  rate:               0.9,   // slightly slower — better for Tamil
  pitch:              1.0,
  volume:             1.0,
  preferredVoiceName: '',
};

interface VoiceContextValue {
  prefs:           VoicePreferences;
  setPrefs:        (p: Partial<VoicePreferences>) => void;
  speakingId:      string | null;
  setSpeakingId:   (id: string | null) => void;
  availableVoices: SpeechSynthesisVoice[];
  tamilVoices:     SpeechSynthesisVoice[];   // ← convenient derived list
  isSupported:     { recognition: boolean; synthesis: boolean };
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export function VoiceProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefsState] = useState<VoicePreferences>(
    () => ({ ...DEFAULT_PREFS, ...storage.get<Partial<VoicePreferences>>('voice_prefs') }),
  );
  const [speakingId,      setSpeakingId]      = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const isSupported = useMemo(() => ({
    recognition: typeof window !== 'undefined' &&
      ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window),
    synthesis: typeof window !== 'undefined' && 'speechSynthesis' in window,
  }), []);

  // ── Load voices ───────────────────────────────────────────────────────────
  // Chrome loads voices asynchronously; Firefox/Safari load them synchronously.
  // We poll in addition to the event so we never miss the initial load.
  useEffect(() => {
    if (!isSupported.synthesis) return;

    function load() {
      const v = window.speechSynthesis.getVoices();
      if (v.length) setAvailableVoices([...v]);
    }

    load(); // synchronous browsers

    window.speechSynthesis.onvoiceschanged = load; // async browsers (Chrome)

    // Polling fallback — Chrome sometimes fires onvoiceschanged before voices
    // are actually present in the array, so we retry a few times.
    const ids: ReturnType<typeof setTimeout>[] = [];
    [200, 500, 1000, 2000].forEach((delay) => {
      ids.push(setTimeout(load, delay));
    });

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      ids.forEach(clearTimeout);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived: voices that can speak Tamil ─────────────────────────────────
  const tamilVoices = useMemo(
    () => availableVoices.filter(v =>
      v.lang.toLowerCase().startsWith('ta') ||
      v.name.toLowerCase().includes('tamil'),
    ),
    [availableVoices],
  );

  const setPrefs = useCallback((partial: Partial<VoicePreferences>) => {
    setPrefsState(prev => {
      const next = { ...prev, ...partial };
      storage.set('voice_prefs', next);
      return next;
    });
  }, []);

  return (
    <VoiceContext.Provider value={{
      prefs, setPrefs,
      speakingId, setSpeakingId,
      availableVoices, tamilVoices,
      isSupported,
    }}>
      {children}
    </VoiceContext.Provider>
  );
}

export function useVoice(): VoiceContextValue {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used within VoiceProvider');
  return ctx;
}
