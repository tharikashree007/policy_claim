import { Upload, Play, ArrowRight, Shield, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { AnimatedSection } from './AnimatedSection';
import { useLanguage } from '@/contexts/LanguageContext';

export function CTASection() {
  const { t, isTamil } = useLanguage();

  const microList = isTamil
    ? ['கிரெடிட் கார்டு தேவையில்லை', 'இலவச திட்டம் உள்ளது', 'எப்போது வேண்டுமானாலும் ரத்து செய்யலாம்', 'SOC 2 சான்றிதழ்']
    : ['No credit card required', 'Free tier available', 'Cancel anytime', 'SOC 2 Certified'];

  return (
    <section className="relative px-6 py-24 overflow-hidden">
      {/* Background */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute inset-0 bg-gradient-to-br from-brand-600/90 via-brand-700/95 to-violet-800/90" />
        {/* Noise texture overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\'/%3E%3C/svg%3E")',
          }}
        />
        {/* Radial glows */}
        <div className="absolute -left-32 -top-32 h-[500px] w-[500px] rounded-full bg-white/5 blur-3xl" />
        <div className="absolute -right-32 -bottom-32 h-[400px] w-[400px] rounded-full bg-violet-400/10 blur-3xl" />
        {/* Grid */}
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
      </div>

      <div className="relative mx-auto max-w-4xl text-center">
        <AnimatedSection>
          {/* Badge */}
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5" />
            {t.landing.cta.badge}
          </span>

          {/* Headline */}
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight text-white md:text-5xl lg:text-6xl">
            {t.landing.cta.title}
          </h2>

          {/* Sub */}
          <p className="mx-auto mt-6 max-w-xl text-lg text-white/70">
            {t.landing.cta.subtitle}
          </p>

          {/* Buttons */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Button
              size="lg"
              asChild
              className="h-13 rounded-2xl bg-white px-8 text-base font-semibold text-brand-700 shadow-xl shadow-black/20 hover:bg-white/95 hover:brightness-100"
            >
              <Link to="/policies/upload">
                <Upload className="h-5 w-5" />
                {t.landing.cta.ctaUpload}
              </Link>
            </Button>

            <Button
              variant="glass"
              size="lg"
              asChild
              className="h-13 rounded-2xl border-white/25 bg-white/10 px-8 text-base text-white backdrop-blur-sm hover:bg-white/20"
            >
              <Link to="/auth/login">
                <Play className="h-4 w-4" />
                {t.landing.cta.ctaDemo}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          {/* Feature micro-list */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-white/60">
            {microList.map((item) => (
              <span key={item} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {item}
              </span>
            ))}
          </div>
        </AnimatedSection>

        {/* Floating logo mark */}
        <motion.div
          animate={{ y: [-6, 6, -6] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -right-6 -top-8 hidden lg:block opacity-10"
          aria-hidden
        >
          <Shield className="h-48 w-48 text-white" />
        </motion.div>
      </div>
    </section>
  );
}
