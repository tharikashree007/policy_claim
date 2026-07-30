import { ArrowRight, Upload, Play, Sparkles, Shield, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';

// Stagger container
const container = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } },
};
const item = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7 } },
};

export function HeroSection() {
  const { t, isTamil } = useLanguage();

  const floatingCards = [
    {
      icon: Shield,
      label: isTamil ? 'காப்பீடு சரிபார்க்கப்பட்டது' : 'Coverage Verified',
      sub: isTamil ? 'உங்கள் விலக்கு ₹25,000' : 'Your deductible is $2,500',
      color: 'from-blue-500 to-brand-600',
      delay: 0.3,
      position: 'left-4 top-1/4 lg:-left-16 lg:top-1/3',
    },
    {
      icon: Zap,
      label: isTamil ? 'கோரல் அங்கீகரிக்கப்பட்டது' : 'Claim Approved',
      sub: isTamil ? '2 நிமிடங்களில் செயலாக்கம்' : 'Processing in 2 minutes',
      color: 'from-emerald-500 to-teal-600',
      delay: 0.5,
      position: 'right-4 top-1/4 lg:-right-16 lg:top-1/4',
    },
    {
      icon: Sparkles,
      label: isTamil ? 'AI பகுப்பாய்வு' : 'AI Analysis',
      sub: isTamil ? '14 பிரிவுகள் மறுஆய்வு' : '14 clauses reviewed',
      color: 'from-violet-500 to-purple-600',
      delay: 0.7,
      position: 'right-4 bottom-1/4 lg:-right-12 lg:bottom-1/3',
    },
  ];

  return (
    <section className="relative overflow-hidden px-6 pb-24 pt-20 md:pt-28 lg:pt-32">
      {/* ── Background radial glow ─────────────────────────────────── */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute left-1/2 top-0 h-[600px] w-[800px] -translate-x-1/2 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/8" />
        <div className="absolute right-0 top-1/4 h-[400px] w-[400px] rounded-full bg-violet-500/8 blur-3xl" />
        <div className="absolute left-0 bottom-0 h-[300px] w-[300px] rounded-full bg-cyan-500/8 blur-3xl" />
        {/* Grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.025] dark:opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      <div className="relative mx-auto max-w-6xl">
        <motion.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="flex flex-col items-center text-center"
        >
          {/* Badge */}
          <motion.div variants={item}>
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-200/60 bg-brand-50/80 px-4 py-1.5 text-xs font-semibold text-brand-700 backdrop-blur-sm dark:border-brand-700/40 dark:bg-brand-900/30 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" />
              {t.landing.hero.badge}
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            variants={item}
            className="mx-auto max-w-4xl text-5xl font-extrabold leading-[1.1] tracking-tight text-foreground md:text-6xl lg:text-7xl"
          >
            {t.landing.hero.titlePrefix}{' '}
            <span className="text-gradient">{t.landing.hero.titleGradient}</span>{' '}
            {t.landing.hero.titleSuffix}
          </motion.h1>

          {/* Sub-headline */}
          <motion.p
            variants={item}
            className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl"
          >
            {t.landing.hero.subtitle}
          </motion.p>

          {/* CTA buttons */}
          <motion.div variants={item} className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Button size="lg" asChild className="h-13 rounded-2xl px-8 text-base shadow-xl shadow-brand-500/25">
              <Link to="/policies/upload">
                <Upload className="h-5 w-5" />
                {t.landing.hero.ctaUpload}
              </Link>
            </Button>
            <Button variant="glass" size="lg" asChild className="h-13 rounded-2xl px-8 text-base border-border/60 bg-background/60 hover:bg-background/80">
              <Link to="/auth/login">
                <Play className="h-4 w-4" />
                {t.landing.hero.ctaDemo}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </motion.div>

          {/* Social proof */}
          <motion.p variants={item} className="mt-6 text-sm text-muted-foreground">
            {t.landing.hero.socialProof}
          </motion.p>

          {/* Hero visual */}
          <motion.div
            variants={item}
            className="relative mt-16 w-full max-w-4xl"
          >
            {/* Main terminal / chat mockup */}
            <div className="relative rounded-3xl border border-border/60 bg-card shadow-2xl shadow-black/10 overflow-hidden">
              {/* Window chrome */}
              <div className="flex items-center gap-2 border-b border-border/60 bg-muted/40 px-5 py-3.5">
                <span className="h-3 w-3 rounded-full bg-red-400/80" />
                <span className="h-3 w-3 rounded-full bg-amber-400/80" />
                <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
                <span className="ml-3 text-xs text-muted-foreground">PolicyGuard AI — Chat Session</span>
              </div>
              {/* Chat body */}
              <div className="flex flex-col gap-4 p-6 md:p-8">
                {/* User message */}
                <div className="flex justify-end">
                  <div className="max-w-sm rounded-2xl rounded-br-sm bg-brand-500 px-4 py-3 text-left text-sm text-white shadow-md">
                    What does my health insurance cover for emergency surgeries?
                  </div>
                </div>
                {/* AI response */}
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-md">
                    <Shield className="h-4 w-4 text-white" />
                  </div>
                  <div className="max-w-lg rounded-2xl rounded-tl-sm border border-border/60 bg-background px-4 py-3 text-left text-sm text-foreground shadow-sm">
                    <p className="font-medium text-brand-500 mb-1">PolicyGuard AI</p>
                    Based on your uploaded policy (Section 4.2 — Emergency Care):
                    <ul className="mt-2 space-y-1.5 text-muted-foreground">
                      <li className="flex items-start gap-2"><span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />Emergency surgeries are <strong className="text-foreground">100% covered</strong> after your $2,500 deductible</li>
                      <li className="flex items-start gap-2"><span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />In-network hospitals have <strong className="text-foreground">no copay limit</strong></li>
                      <li className="flex items-start gap-2"><span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />Out-of-network: 60% reimbursement up to $50,000/year</li>
                    </ul>
                    <p className="mt-2 text-xs text-muted-foreground">Source: Policy.pdf · Page 12</p>
                  </div>
                </div>
                {/* Typing indicator */}
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-md">
                    <Shield className="h-4 w-4 text-white" />
                  </div>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border/60 bg-background px-4 py-3">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="h-2 w-2 rounded-full bg-muted-foreground/50"
                        animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                        transition={{ duration: 1, delay: i * 0.2, repeat: Infinity }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Floating info cards */}
            {floatingCards.map(({ icon: Icon, label, sub, color, delay, position }) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, scale: 0.8, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay, duration: 0.6, ease: 'easeOut' }}
                className={`absolute z-10 hidden lg:flex items-center gap-3 rounded-2xl border border-border/60 bg-card/90 px-4 py-3 shadow-xl backdrop-blur-xl ${position}`}
              >
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${color} shadow-md`}>
                  <Icon className="h-4 w-4 text-white" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground">{sub}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
