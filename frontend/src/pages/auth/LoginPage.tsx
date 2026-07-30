import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, Shield, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { authService } from '@/services/auth.service';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const a = t.auth;
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  function validate() {
    const errs: typeof fieldErrors = {};
    if (!email.trim()) errs.email = a.emailRequired;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = a.emailInvalid;
    if (!password) errs.password = a.passwordRequired;
    else if (password.length < 6) errs.password = a.passwordMin;
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!validate()) return;
    setIsLoading(true);
    try {
      const token = await authService.login({ email, password });
      await login(token);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg ?? a.invalidCredentials);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="rounded-3xl border border-border/60 bg-card/80 p-8 shadow-2xl shadow-black/8 backdrop-blur-xl">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-500/30">
          <Shield className="h-7 w-7 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">{a.welcomeBack}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{a.signInSubtitle}</p>
      </div>

      {error && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="mb-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </motion.div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input label={a.emailAddress} type="email" placeholder="you@example.com"
          value={email} onChange={(e) => { setEmail(e.target.value); setFieldErrors(p => ({ ...p, email: '' })); }}
          error={fieldErrors.email} leftIcon={<Mail className="h-4 w-4" />} autoComplete="email" autoFocus />

        <Input label={a.password} type={showPass ? 'text' : 'password'} placeholder={a.password}
          value={password} onChange={(e) => { setPassword(e.target.value); setFieldErrors(p => ({ ...p, password: '' })); }}
          error={fieldErrors.password} leftIcon={<Lock className="h-4 w-4" />}
          rightIcon={
            <button type="button" onClick={() => setShowPass(v => !v)}
              className="text-muted-foreground hover:text-foreground transition-colors" aria-label={showPass ? 'Hide' : 'Show'}>
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          } autoComplete="current-password" />

        <div className="flex items-center justify-between pt-1">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" className="h-4 w-4 rounded border-input accent-brand-500" />
            {a.rememberMe}
          </label>
          <Link to="/auth/forgot-password" className="text-sm text-brand-500 hover:text-brand-600 transition-colors">
            {a.forgotPassword}
          </Link>
        </div>

        <Button type="submit" isLoading={isLoading} className="mt-2 w-full h-11 text-base rounded-xl">
          {!isLoading && a.signIn}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <div className="relative my-6 flex items-center gap-3">
        <div className="flex-1 border-t border-border/60" />
        <span className="text-xs text-muted-foreground">{t.common.or}</span>
        <div className="flex-1 border-t border-border/60" />
      </div>

      <div className="rounded-xl border border-brand-500/20 bg-brand-500/5 p-3 text-center">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-brand-500">{a.demo}:</span> {a.demoHint}
        </p>
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {a.noAccount}{' '}
        <Link to="/auth/register" className="font-medium text-brand-500 hover:text-brand-600 transition-colors">
          {a.createOne}
        </Link>
      </p>
    </div>
  );
}
