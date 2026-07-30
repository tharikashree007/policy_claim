import { useVoice } from '@/contexts/VoiceContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { cn } from '@/utils/cn';

// ── Toggle switch ─────────────────────────────────────────────────────────────
function Toggle({
  checked,
  onChange,
  label,
  desc,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  desc?: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border/60 p-3.5">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-6 w-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          checked ? 'bg-brand-500' : 'bg-muted',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  );
}

// ── Range slider ──────────────────────────────────────────────────────────────
function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <span className="text-xs text-muted-foreground tabular-nums">
          {format ? format(value) : value.toFixed(1)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-brand-500"
      />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function VoiceSettings() {
  const { prefs, setPrefs, availableVoices, tamilVoices, isSupported } = useVoice();
  const { language, isTamil, t } = useLanguage();
  const v = t.voice;

  // Voices for the current app language
  const langPrefix     = isTamil ? 'ta' : 'en';
  const relevantVoices = isTamil
    ? tamilVoices
    : availableVoices.filter(v => v.lang.toLowerCase().startsWith('en'));

  const otherVoices = availableVoices.filter(
    v => !v.lang.toLowerCase().startsWith(langPrefix),
  );

  if (!isSupported.recognition && !isSupported.synthesis) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {v.notSupported}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── Tamil: using Google TTS fallback ── */}
      {isTamil && tamilVoices.length === 0 && isSupported.synthesis && (
        <div className="rounded-xl border border-brand-500/30 bg-brand-500/8 p-4 space-y-2">
          <p className="text-sm font-semibold text-brand-700 dark:text-brand-300">
            🌐 Google தமிழ் TTS பயன்படுத்தப்படுகிறது
          </p>
          <p className="text-xs text-brand-600 dark:text-brand-400 leading-relaxed">
            உங்கள் கணினியில் தமிழ் குரல் இல்லை — தானாக Google மொழிபெயர்ப்பு TTS பயன்படுத்தப்படும்.
            இணைய இணைப்பு தேவை. குரல் தரம் நன்றாக இருக்கும்.
          </p>
          <p className="text-[10px] text-brand-500/70">
            💡 இன்னும் சிறந்த தரத்திற்கு: Windows → Settings → Time &amp; Language → Speech → Add voices → தமிழ் (இந்தியா)
          </p>
        </div>
      )}

      {/* ── Tamil voices found ── */}
      {isTamil && tamilVoices.length > 0 && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <span className="text-base">✅</span>
          <span>
            {tamilVoices.length} தமிழ் குரல்{tamilVoices.length > 1 ? 'கள்' : ''} கிடைக்கின்றன:{' '}
            {tamilVoices.map(v => v.name).join(', ')}
          </span>
        </div>
      )}

      {/* ── Voice Output ── */}
      <Card>
        <CardHeader>
          <CardTitle>{v.voiceOutput}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Toggle
            checked={prefs.voiceOutputEnabled}
            onChange={(val) => setPrefs({ voiceOutputEnabled: val })}
            label={v.enableVoiceResponses}
            desc={v.enableVoiceResponsesDesc}
          />
        </CardContent>
      </Card>

      {/* ── Voice Input ── */}
      <Card>
        <CardHeader>
          <CardTitle>{v.voiceInput}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Toggle
            checked={prefs.voiceInputEnabled}
            onChange={(val) => setPrefs({ voiceInputEnabled: val })}
            label={v.enableVoiceCommands}
            desc={v.enableVoiceCommandsDesc}
          />
          <Toggle
            checked={prefs.autoSendOnSilence}
            onChange={(val) => setPrefs({ autoSendOnSilence: val })}
            label={v.autoSend}
            desc={v.autoSendDesc}
          />
        </CardContent>
      </Card>

      {/* ── Speech Controls ── */}
      <Card>
        <CardHeader>
          <CardTitle>{isTamil ? 'பேச்சு கட்டுப்பாடுகள்' : 'Speech Controls'}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <Slider
            label={v.speechRate}
            value={prefs.rate}
            min={0.5}
            max={2.0}
            step={0.1}
            onChange={(val) => setPrefs({ rate: val })}
            format={(v) => `${v.toFixed(1)}×`}
          />
          <Slider
            label={v.pitch}
            value={prefs.pitch}
            min={0.0}
            max={2.0}
            step={0.1}
            onChange={(val) => setPrefs({ pitch: val })}
          />
          <Slider
            label={v.volume}
            value={prefs.volume}
            min={0.0}
            max={1.0}
            step={0.05}
            onChange={(val) => setPrefs({ volume: val })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
        </CardContent>
      </Card>

      {/* ── Preferred Voice picker ── */}
      {isSupported.synthesis && availableVoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{v.preferredVoice}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <select
              value={prefs.preferredVoiceName}
              onChange={(e) => setPrefs({ preferredVoiceName: e.target.value })}
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">{v.defaultVoice}</option>

              {/* Current-language voices group */}
              {relevantVoices.length > 0 && (
                <optgroup label={isTamil ? 'தமிழ் குரல்கள் 🎙️' : 'English Voices 🎙️'}>
                  {relevantVoices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name} ({voice.lang}){voice.localService ? ' ★' : ''}
                    </option>
                  ))}
                </optgroup>
              )}

              {/* Other voices */}
              {otherVoices.length > 0 && (
                <optgroup label={isTamil ? 'மற்ற குரல்கள்' : 'Other Voices'}>
                  {otherVoices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name} ({voice.lang})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <p className="text-xs text-muted-foreground bg-muted/50 rounded-xl p-3">
              ℹ️ {v.languageNote}
              {isTamil && ' ★ குறி உள்ள குரல்கள் சிறந்தவை (offline/local).'}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
