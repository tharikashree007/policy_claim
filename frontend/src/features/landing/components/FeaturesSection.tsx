import {
  Brain,
  FileSearch,
  ShieldCheck,
  Zap,
  MessageSquare,
  BarChart3,
  Clock,
  Lock,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedSection } from './AnimatedSection';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55 } },
};

export function FeaturesSection() {
  const { t, isTamil } = useLanguage();

  const features = [
    {
      icon: Brain,
      title: isTamil ? 'பல-முகவர் AI எஞ்சின்' : 'Multi-Agent AI Engine',
      description: isTamil
        ? 'பல தனித்துவமான AI முகவர்கள் ஒரே நேரத்தில் இயங்குகின்றன — ஒன்று பிரிவுகளை பிரித்தெடுக்கிறது, ஒன்று விலக்குகளை கண்டறிகிறது.'
        : 'Multiple specialized AI agents work in parallel — one extracts clauses, one identifies exclusions, another calculates risk.',
      color: 'from-violet-500 to-purple-600',
      glow: 'shadow-violet-500/20',
    },
    {
      icon: FileSearch,
      title: isTamil ? 'ஆழ்ந்த பாலிசி பகுப்பாய்வு' : 'Deep Policy Analysis',
      description: isTamil
        ? 'ஒவ்வொரு பிரிவு, ரைடர் மற்றும் விலக்கும் எளிய மொழியில் விளக்கப்பட்டுகின்றன. சட்ட கடினங்கள் இல்லை.'
        : 'Every clause, rider, and exclusion is parsed and explained in plain English. No legalese.',
      color: 'from-blue-500 to-brand-600',
      glow: 'shadow-brand-500/20',
    },
    {
      icon: MessageSquare,
      title: isTamil ? 'உரையாடல் வினா-விடை' : 'Conversational Q&A',
      description: isTamil
        ? 'உங்கள் பாலிசி பற்றி எது வேண்டுமானாலும் இயற்கை மொழியில் கேளுங்கள். சான்றளிக்கப்பட்ட பதில்களை உடனடியாகப் பெறுங்கள்.'
        : 'Ask anything about your policy in natural language. Get cited, sourced answers instantly.',
      color: 'from-cyan-500 to-teal-600',
      glow: 'shadow-cyan-500/20',
    },
    {
      icon: ShieldCheck,
      title: isTamil ? 'கோரல் தயார்நிலை மதிப்பீடு' : 'Claim Readiness Score',
      description: isTamil
        ? 'உங்கள் கோரல் தகுதியுடையதா, என்ன ஆவணங்கள் தேவை, எவ்வளவு தொகை எதிர்பார்க்கலாம் என்பதை உடனடியாக அறியுங்கள்.'
        : 'Instantly know if your claim qualifies, what documents you need, and what amount to expect.',
      color: 'from-emerald-500 to-green-600',
      glow: 'shadow-emerald-500/20',
    },
    {
      icon: Zap,
      title: isTamil ? 'உடனடி செயலாக்கம்' : 'Instant Processing',
      description: isTamil
        ? 'எந்தவொரு PDF பாலிசியையும் பதிவேற்றி 30 விநாடிகளுக்குள் முழுமையான அமைக்கப்பட்ட பகுப்பாய்வைப் பெறுங்கள்.'
        : 'Upload any PDF policy and get a full structured analysis in under 30 seconds.',
      color: 'from-amber-500 to-orange-500',
      glow: 'shadow-amber-500/20',
    },
    {
      icon: BarChart3,
      title: isTamil ? 'காப்பீட்டு டாஷ்போர்டு' : 'Coverage Dashboard',
      description: isTamil
        ? 'உங்கள் அனைத்து பாலிசிகளிலும் உள்ள காப்பீட்டு வரம்புகள் மற்றும் விலக்குகளின் காட்சி விவரிப்பு.'
        : 'Visual breakdown of your coverage limits, deductibles, and gaps across all policies.',
      color: 'from-rose-500 to-pink-600',
      glow: 'shadow-rose-500/20',
    },
    {
      icon: Clock,
      title: isTamil ? 'அமர்வு வரலாறு' : 'Session History',
      description: isTamil
        ? 'ஒவ்வொரு உரையாடலும் பகுப்பாய்வும் சேமிக்கப்படும். நீங்கள் விட்ட இடத்திலிருந்து எப்போது வேண்டுமானாலும் தொடரலாம்.'
        : 'Every conversation and analysis is saved. Come back anytime to continue where you left off.',
      color: 'from-indigo-500 to-blue-600',
      glow: 'shadow-indigo-500/20',
    },
    {
      icon: Lock,
      title: isTamil ? 'நிறுவன பாதுகாப்பு' : 'Enterprise Security',
      description: isTamil
        ? 'முழுமையான குறியாக்கம், SOC 2 இணக்கம் மற்றும் முக்கியமான பாலிசிகளுக்கு பூஜ்ஜிய தரவு சேமிப்பு விருப்பங்கள்.'
        : 'End-to-end encryption, SOC 2 compliance, and zero data retention options for sensitive policies.',
      color: 'from-slate-500 to-gray-600',
      glow: 'shadow-slate-500/20',
    },
  ];

  return (
    <section id="features" className="relative px-6 py-24">
      {/* Background */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-muted/20 to-transparent" aria-hidden />

      <div className="relative mx-auto max-w-6xl">
        {/* Header */}
        <AnimatedSection className="mb-16 text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
            {t.landing.features.tag}
          </span>
          <h2 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
            {t.landing.features.title}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            {t.landing.features.subtitle}
          </p>
        </AnimatedSection>

        {/* Grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {features.map(({ icon: Icon, title, description, color, glow }) => (
            <motion.div
              key={title}
              variants={cardVariants}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className={cn(
                'group relative flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-6',
                'cursor-default transition-shadow duration-300 hover:shadow-lg',
                `hover:${glow}`,
              )}
            >
              {/* Icon */}
              <span
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br shadow-md transition-transform duration-300 group-hover:scale-110',
                  color,
                )}
              >
                <Icon className="h-5 w-5 text-white" aria-hidden />
              </span>
              {/* Text */}
              <div>
                <h3 className="font-semibold text-foreground">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
              {/* Hover glow */}
              <div
                className={cn(
                  'pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100',
                  'bg-gradient-to-br from-transparent to-transparent',
                )}
              />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
