import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Shield, ArrowRight, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { authService } from '@/services/auth.service';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function RegisterPage() {
  const { login } = useAuth();
  const { t, isTamil } = useLanguage();
  const a = t.auth;
  const navigate = useNavigate();

  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '' });
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function set(field: string, value: string) {
    setForm(p => ({ ...p, [field]: value }));
    setFieldErrors(p => ({ ...p, [field]: '' }));
  }

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.full_name.trim()) errs.full_name = a.nameRequired;
    if (!form.email.trim()) errs.email = a.emailRequired;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = a.emailInvalid;
    if (!form.password) errs.password = a.passwordRequired;
    else if (form.password.length < 8) errs.password = a.passwordMin8;
    if (form.password !== form.confirm) errs.confirm = a.passwordMismatch;
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!validate()) return;
    setIsLoading(true);
    try {
      await authService.register({ full_name: form.full_name, email: form.email, password: form.password });
      const token = await authService.login({ email: form.email, password: form.password });
      await login(token);
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? t.common.error);
    } finally {
      setIsLoading(false);
    }
  }

  const strength = !form.password ? 0
    : form.password.length >= 8 && /[A-Z]/.test(form.password) && /[0-9]/.test(form.password) ? 3
    : form.password.length >= 8 ? 2 : 1;
  const strengthLabel = ['', a.passwordWeak, a.passwordGood, a.passwordStrong][strength];
  const strengthColor = ['', 'bg-red-500', 'bg-amber-500', 'bg-emerald-500'][strength];

  // Perks — translated
  const perks = [
    isTamil ? 'வரம்பற்ற பாலிசி பகுப்பாய்வு' : 'Analyze unlimited policies',
    isTamil ? 'பல-முகவர் AI விளக்கங்கள்' : 'Multi-agent AI explanations',
    isTamil ? 'கோரல் வழிகாட்டுதல்' : 'Claim guidance & tracking',
    isTamil ? 'சட்ட அறிவிப்பு பகுப்பாய்வு' : 'Legal notice analysis',
  ];

  return (
    <div className="rounded-3xl border border-border/60 bg-card/80 p-8 shadow-2xl shadow-black/8 backdrop-blur-xl">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-500/30">
          <Shield className="h-7 w-7 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">{a.createAccountTitle}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{a.createAccountSubtitle}</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-2">
        {perks.map(p => (
          <div key={p} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />{p}
          </div>
        ))}
      </div>

      {error && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="mb-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </motion.div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input label={a.fullName} type="text" placeholder="Jane Smith"
          value={form.full_name} onChange={e => set('full_name', e.target.value)}
          error={fieldErrors.full_name} leftIcon={<User className="h-4 w-4" />} autoComplete="name" autoFocus />

        <Input label={a.emailAddress} type="email" placeholder="you@example.com"
          value={form.email} onChange={e => set('email', e.target.value)}
          error={fieldErrors.email} leftIcon={<Mail className="h-4 w-4" />} autoComplete="email" />

        <div className="space-y-1.5">
          <Input label={a.password} type={showPass ? 'text' : 'password'} placeholder={a.passwordMin8}
            value={form.password} onChange={e => set('password', e.target.value)}
            error={fieldErrors.password} leftIcon={<Lock className="h-4 w-4" />}
            rightIcon={
              <button type="button" onClick={() => setShowPass(v => !v)}
                className="text-muted-foreground hover:text-foreground transition-colors">
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            } autoComplete="new-password" />
          {form.password && (
            <div className="flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3].map(n => (
                  <div key={n} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${strength >= n ? strengthColor : 'bg-muted'}`} />
                ))}
              </div>
              <span className="text-xs text-muted-foreground">{strengthLabel}</span>
            </div>
          )}
        </div>

        <Input label={a.confirmPassword} type={showPass ? 'text' : 'password'} placeholder={a.confirmPassword}
          value={form.confirm} onChange={e => set('confirm', e.target.value)}
          error={fieldErrors.confirm} leftIcon={<Lock className="h-4 w-4" />} autoComplete="new-password" />

        <p className="text-xs text-muted-foreground pt-1">
          {a.termsPrefix}{' '}
          <Link to="/terms" className="text-brand-500 hover:underline">{a.terms}</Link> {t.common.and}{' '}
          <Link to="/privacy" className="text-brand-500 hover:underline">{a.privacy}</Link>.
        </p>

        <Button type="submit" isLoading={isLoading} className="w-full h-11 text-base rounded-xl">
          {!isLoading && a.createAccount}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {a.alreadyHave}{' '}
        <Link to="/auth/login" className="font-medium text-brand-500 hover:text-brand-600 transition-colors">
          {a.signInLink}
        </Link>
      </p>
    </div>
  );
}
