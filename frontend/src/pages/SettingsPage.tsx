import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User, Shield, Bell, Globe, Sun, Moon, Monitor,
  Check, Save, Eye, EyeOff, Lock, Mic,
} from 'lucide-react';
import { VoiceSettings } from '@/components/voice/VoiceSettings';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { Avatar } from '@/components/ui/Avatar';
import { Separator } from '@/components/ui/Separator';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/utils/cn';
import type { Language, ThemeMode } from '@/types';

// ── Profile Tab ───────────────────────────────────────────────────────────────
function ProfileTab() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const s = t.settings;
  const [form, setForm] = useState({
    full_name: user?.full_name ?? '',
    email: user?.email ?? '',
    phone: '',
  });
  const [saved, setSaved] = useState(false);

  async function save() {
    await new Promise(r => setTimeout(r, 600));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardHeader><CardTitle>{s.profileTitle}</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-5">
          <Avatar name={user?.full_name} size="xl" />
          <div>
            <Button size="sm" variant="outline">{s.changePhoto}</Button>
            <p className="mt-1 text-xs text-muted-foreground">{s.photoHint}</p>
          </div>
        </div>
        <Separator />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={s.fullName}
            value={form.full_name}
            onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
          />
          <Input
            label={s.email}
            type="email"
            value={form.email}
            onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
          />
          <Input
            label={s.phone}
            placeholder="+91 98765 43210"
            value={form.phone}
            onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
          />
        </div>
        <div className="flex justify-end">
          <Button onClick={save}>
            {saved
              ? <><Check className="h-4 w-4" />{t.common.saved}</>
              : <><Save className="h-4 w-4" />{t.common.save}</>
            }
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Theme Tab ─────────────────────────────────────────────────────────────────
function ThemeTab() {
  const { theme, setTheme } = useTheme();
  const { t } = useLanguage();
  const s = t.settings;

  const options: { value: ThemeMode; label: string; icon: React.ElementType; desc: string }[] = [
    { value: 'light',  label: s.light,  icon: Sun,     desc: s.lightDesc },
    { value: 'dark',   label: s.dark,   icon: Moon,    desc: s.darkDesc },
    { value: 'system', label: s.system, icon: Monitor, desc: s.systemDesc },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{s.appearanceTitle}</CardTitle>
        <p className="text-sm text-muted-foreground">{s.appearanceSubtitle}</p>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-3">
          {options.map(({ value, label, icon: Icon, desc }) => (
            <button
              key={value}
              onClick={() => setTheme(value)}
              className={cn(
                'relative flex flex-col items-center gap-3 rounded-2xl border-2 p-6 text-center transition-all',
                theme === value
                  ? 'border-brand-500 bg-brand-500/5'
                  : 'border-border hover:border-brand-500/40 hover:bg-accent/50',
              )}
            >
              {theme === value && (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500">
                  <Check className="h-3 w-3 text-white" />
                </span>
              )}
              <Icon className={cn('h-8 w-8', theme === value ? 'text-brand-500' : 'text-muted-foreground')} />
              <div>
                <p className={cn('font-semibold', theme === value ? 'text-brand-500' : 'text-foreground')}>{label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
              </div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Language Tab ──────────────────────────────────────────────────────────────
function LanguageTab() {
  const { language, setLanguage, t } = useLanguage();
  const s = t.settings;

  const options: { value: Language; label: string; native: string; desc: string }[] = [
    { value: 'en', label: 'English', native: 'English', desc: 'Full interface and AI responses in English' },
    { value: 'ta', label: 'Tamil',   native: 'தமிழ்',  desc: 'AI explanations translated to Tamil. Original policy clauses remain unchanged.' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{s.languageTitle}</CardTitle>
        <p className="text-sm text-muted-foreground">{s.languageSubtitle}</p>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2">
          {options.map(({ value, label, native, desc }) => (
            <button
              key={value}
              onClick={() => setLanguage(value)}
              className={cn(
                'relative flex flex-col items-start gap-2 rounded-2xl border-2 p-5 text-left transition-all',
                language === value ? 'border-brand-500 bg-brand-500/5' : 'border-border hover:border-brand-500/40',
              )}
            >
              {language === value && (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500">
                  <Check className="h-3 w-3 text-white" />
                </span>
              )}
              <p className={cn('text-2xl font-bold', language === value ? 'text-brand-500' : 'text-foreground')}>
                {native}
              </p>
              <p className="text-sm font-medium text-foreground">{label}</p>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground bg-muted/50 rounded-xl p-3">
          ℹ️ {s.languageNote}
        </p>
      </CardContent>
    </Card>
  );
}

// ── Notifications Tab ─────────────────────────────────────────────────────────
function NotificationsTab() {
  const { t } = useLanguage();
  const s = t.settings;

  const [prefs, setPrefs] = useState({
    policy_expiry: true,
    premium_due: true,
    claim_updates: true,
    survey_reminders: true,
    document_deadlines: true,
    ai_insights: true,
    weekly_summary: true,
  });

  const toggle = (key: keyof typeof prefs) =>
    setPrefs(p => ({ ...p, [key]: !p[key] }));

  const groups = [
    {
      title: s.policyAlerts,
      items: [
        { key: 'policy_expiry',      label: s.policyExpiry,      desc: s.policyExpiryDesc },
        { key: 'premium_due',        label: s.premiumDue,        desc: s.premiumDueDesc },
      ],
    },
    {
      title: s.claimUpdates,
      items: [
        { key: 'claim_updates',      label: s.claimUpdatesLabel, desc: s.claimUpdatesDesc },
        { key: 'survey_reminders',   label: s.surveyReminders,   desc: s.surveyRemindersDesc },
        { key: 'document_deadlines', label: s.docDeadlines,      desc: s.docDeadlinesDesc },
      ],
    },
    {
      title: s.aiInsights,
      items: [
        { key: 'ai_insights',        label: s.aiInsightsLabel,   desc: s.aiInsightsDesc },
        { key: 'weekly_summary',     label: s.weeklySummary,     desc: s.weeklySummaryDesc },
      ],
    },
  ];

  return (
    <Card>
      <CardHeader><CardTitle>{s.notifTitle}</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        {groups.map(({ title, items }) => (
          <div key={title}>
            <p className="text-sm font-semibold text-foreground mb-3">{title}</p>
            <div className="space-y-3">
              {items.map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between rounded-xl border border-border/60 p-3.5">
                  <div>
                    <p className="text-sm font-medium text-foreground">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <button
                    role="switch"
                    aria-checked={prefs[key as keyof typeof prefs]}
                    onClick={() => toggle(key as keyof typeof prefs)}
                    className={cn(
                      'relative h-6 w-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      prefs[key as keyof typeof prefs] ? 'bg-brand-500' : 'bg-muted',
                    )}
                  >
                    <span className={cn(
                      'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
                      prefs[key as keyof typeof prefs] ? 'translate-x-5' : 'translate-x-0.5',
                    )} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// ── Security Tab ──────────────────────────────────────────────────────────────
function SecurityTab() {
  const { t } = useLanguage();
  const s = t.settings;

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ current: '', newPass: '', confirm: '' });
  const [saved, setSaved] = useState(false);

  async function save() {
    await new Promise(r => setTimeout(r, 600));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    setForm({ current: '', newPass: '', confirm: '' });
  }

  const securityRows = [
    { label: s.twoFA,          value: s.twoFAValue,         status: 'warning'  as const },
    { label: s.lastLogin,      value: 'Today, 9:30 AM',     status: 'success'  as const },
    { label: s.activeSessions, value: '1 session',          status: 'success'  as const },
    { label: s.encryption,     value: s.encryptionValue,    status: 'success'  as const },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>{s.securityTitle}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Input
            label={s.currentPassword}
            type={showCurrent ? 'text' : 'password'}
            value={form.current}
            onChange={e => setForm(p => ({ ...p, current: e.target.value }))}
            leftIcon={<Lock className="h-4 w-4" />}
            rightIcon={
              <button type="button" onClick={() => setShowCurrent(v => !v)}>
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          <Input
            label={s.newPassword}
            type={showNew ? 'text' : 'password'}
            value={form.newPass}
            onChange={e => setForm(p => ({ ...p, newPass: e.target.value }))}
            leftIcon={<Lock className="h-4 w-4" />}
            rightIcon={
              <button type="button" onClick={() => setShowNew(v => !v)}>
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          <Input
            label={s.confirmPassword}
            type="password"
            value={form.confirm}
            onChange={e => setForm(p => ({ ...p, confirm: e.target.value }))}
            leftIcon={<Lock className="h-4 w-4" />}
          />
          <div className="flex justify-end">
            <Button onClick={save}>
              {saved
                ? <><Check className="h-4 w-4" />{t.common.saved}</>
                : <><Save className="h-4 w-4" />{s.updatePassword}</>
              }
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{s.securityOverview}</CardTitle></CardHeader>
        <CardContent>
          {securityRows.map(({ label, value, status }) => (
            <div key={label} className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
              <span className="text-sm text-foreground">{label}</span>
              <Badge variant={status}>{value}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const s = t.settings;

  const TABS = [
    { id: 'profile',       label: s.profile,       icon: User },
    { id: 'theme',         label: s.appearance,    icon: Sun },
    { id: 'language',      label: s.language,      icon: Globe },
    { id: 'notifications', label: s.notifications, icon: Bell },
    { id: 'security',      label: s.security,      icon: Shield },
    { id: 'voice',         label: t.voice.voiceTab, icon: Mic },
  ];

  const activeTab = TABS.find(tb => tb.id === tab) ? tab! : 'profile';

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-foreground">{s.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{s.subtitle}</p>
      </motion.div>

      <Tabs value={activeTab} onValueChange={v => navigate(`/settings/${v}`, { replace: true })}>
        <div className="overflow-x-auto">
          <TabsList className="mb-6 h-auto flex-wrap gap-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <TabsTrigger key={id} value={id}>
                <Icon className="h-3.5 w-3.5" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="profile">       <ProfileTab />       </TabsContent>
        <TabsContent value="theme">         <ThemeTab />         </TabsContent>
        <TabsContent value="language">      <LanguageTab />      </TabsContent>
        <TabsContent value="notifications"> <NotificationsTab /> </TabsContent>
        <TabsContent value="security">      <SecurityTab />      </TabsContent>
        <TabsContent value="voice">         <VoiceSettings />    </TabsContent>
      </Tabs>
    </div>
  );
}
