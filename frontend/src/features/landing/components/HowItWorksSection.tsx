import { Upload, Cpu, MessageSquare, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedSection } from './AnimatedSection';
import { cn } from '@/utils/cn';

const steps = [
  {
    step: '01',
    icon: Upload,
    title: 'Upload Your Policy',
    description:
      'Drag and drop any insurance PDF — health, auto, home, life, or commercial. We support all major formats and insurers.',
    color: 'from-brand-500 to-brand-700',
    glow: 'shadow-brand-500/30',
    accent: 'text-brand-500',
  },
  {
    step: '02',
    icon: Cpu,
    title: 'AI Analyzes Every Clause',
    description:
      'Our multi-agent system simultaneously extracts coverage limits, exclusions, riders, and claim procedures in seconds.',
    color: 'from-violet-500 to-purple-600',
    glow: 'shadow-violet-500/30',
    accent: 'text-violet-500',
  },
  {
    step: '03',
    icon: MessageSquare,
    title: 'Ask Anything',
    description:
      'Chat with your policy in plain English. Ask about specific scenarios, coverage gaps, or what to do when filing a claim.',
    color: 'from-cyan-500 to-teal-600',
    glow: 'shadow-cyan-500/30',
    accent: 'text-cyan-500',
  },
  {
    step: '04',
    icon: CheckCircle2,
    title: 'Get Actionable Insights',
    description:
      'Receive a clear coverage report, claim readiness score, and personalized recommendations to maximize your benefits.',
    color: 'from-emerald-500 to-green-600',
    glow: 'shadow-emerald-500/30',
    accent: 'text-emerald-500',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="relative px-6 py-24">
      {/* Subtle grid bg */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/5 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl">
        {/* Header */}
        <AnimatedSection className="mb-16 text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
            How It Works
          </span>
          <h2 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
            From upload to insight in{' '}
            <span className="text-gradient">30 seconds</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
            Four simple steps. No setup. No training. Just answers.
          </p>
        </AnimatedSection>

        {/* Steps */}
        <div className="relative grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {/* Connector line (desktop) */}
          <div className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-10 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent lg:block" aria-hidden />

          {steps.map(({ step, icon: Icon, title, description, color, glow, accent }, i) => (
            <AnimatedSection key={step} delay={i * 0.12} className="relative flex flex-col items-center text-center">
              {/* Icon circle */}
              <motion.div
                whileHover={{ scale: 1.05 }}
                transition={{ type: 'spring', stiffness: 300 }}
                className={cn(
                  'relative z-10 mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br shadow-xl',
                  color,
                  glow,
                )}
              >
                <Icon className="h-9 w-9 text-white" />
                {/* Step badge */}
                <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-[10px] font-bold text-background shadow-md">
                  {step}
                </span>
              </motion.div>

              <h3 className="text-lg font-semibold text-foreground">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>

              {/* Step number watermark */}
              <span className={cn('mt-4 text-5xl font-black opacity-5 select-none', accent)}>
                {step}
              </span>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
}
