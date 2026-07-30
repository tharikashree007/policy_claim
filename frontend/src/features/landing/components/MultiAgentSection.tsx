import { motion } from 'framer-motion';
import {
  Brain,
  FileText,
  Scale,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { AnimatedSection } from './AnimatedSection';
import { cn } from '@/utils/cn';

const agents = [
  {
    id: 'orchestrator',
    icon: Brain,
    name: 'Orchestrator Agent',
    role: 'Coordinates all agents, manages task queue, synthesizes final output',
    color: 'from-brand-500 to-brand-700',
    ring: 'ring-brand-500/30',
    pulse: true,
  },
  {
    id: 'extractor',
    icon: FileText,
    name: 'Extraction Agent',
    role: 'Parses raw PDF text, identifies clauses, structures data',
    color: 'from-violet-500 to-purple-600',
    ring: 'ring-violet-500/30',
    pulse: false,
  },
  {
    id: 'legal',
    icon: Scale,
    name: 'Legal Analysis Agent',
    role: 'Interprets policy language, cross-references regulatory requirements',
    color: 'from-amber-500 to-orange-500',
    ring: 'ring-amber-500/30',
    pulse: false,
  },
  {
    id: 'exclusion',
    icon: AlertTriangle,
    name: 'Exclusion Agent',
    role: 'Surfaces hidden exclusions, limitations, and coverage gaps',
    color: 'from-rose-500 to-red-600',
    ring: 'ring-rose-500/30',
    pulse: false,
  },
  {
    id: 'risk',
    icon: TrendingUp,
    name: 'Risk Assessment Agent',
    role: 'Calculates claim probability, coverage adequacy, and risk score',
    color: 'from-emerald-500 to-teal-600',
    ring: 'ring-emerald-500/30',
    pulse: false,
  },
];

// Animated connection line between orchestrator and each agent
function ConnectionLine({ delay }: { delay: number }) {
  return (
    <motion.div
      className="absolute left-1/2 h-px w-full bg-gradient-to-r from-brand-500/60 to-transparent"
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.5, ease: 'easeOut' }}
      style={{ originX: 0 }}
    />
  );
}

export function MultiAgentSection() {
  return (
    <section id="multi-agent" className="relative px-6 py-24">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute right-0 top-0 h-[500px] w-[500px] rounded-full bg-violet-500/6 blur-3xl" />
        <div className="absolute left-0 bottom-0 h-[400px] w-[400px] rounded-full bg-brand-500/6 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl">
        {/* Header */}
        <AnimatedSection className="mb-16 text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5" />
            Multi-Agent Workflow
          </span>
          <h2 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
            Five AI agents working{' '}
            <span className="text-gradient">in parallel</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Unlike single-model AI tools, PolicyGuard uses a multi-agent architecture where each
            specialized agent focuses on one dimension of your policy — delivering deeper, faster, more accurate results.
          </p>
        </AnimatedSection>

        {/* Agent diagram */}
        <div className="relative">
          {/* Center orchestrator */}
          <AnimatedSection className="flex justify-center">
            <motion.div
              whileHover={{ scale: 1.04 }}
              transition={{ type: 'spring', stiffness: 300 }}
              className="relative z-10 flex flex-col items-center gap-3 rounded-3xl border-2 border-brand-500/30 bg-gradient-to-br from-brand-500/10 to-brand-700/10 px-8 py-6 shadow-2xl shadow-brand-500/10 backdrop-blur-sm"
            >
              <motion.div
                animate={{ boxShadow: ['0 0 0 0 rgba(59,130,246,0)', '0 0 0 16px rgba(59,130,246,0.15)', '0 0 0 0 rgba(59,130,246,0)'] }}
                transition={{ duration: 2.5, repeat: Infinity }}
                className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg"
              >
                <Brain className="h-7 w-7 text-white" />
              </motion.div>
              <div className="text-center">
                <p className="font-bold text-foreground">Orchestrator Agent</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Central coordinator</p>
              </div>
              {/* Pulsing ring */}
              <motion.span
                animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ duration: 2.5, repeat: Infinity }}
                className="pointer-events-none absolute inset-0 rounded-3xl border-2 border-brand-500/40"
              />
            </motion.div>
          </AnimatedSection>

          {/* Sub-agents grid */}
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {agents.slice(1).map(({ id, icon: Icon, name, role, color, ring }, i) => (
              <AnimatedSection key={id} delay={0.1 + i * 0.1}>
                <motion.div
                  whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  className={cn(
                    'group relative flex flex-col items-start gap-3 rounded-2xl border border-border/60 bg-card p-5 shadow-sm transition-shadow hover:shadow-lg',
                    `hover:ring-2 ${ring}`,
                  )}
                >
                  {/* Arrow from top */}
                  <div className="absolute -top-5 left-1/2 flex -translate-x-1/2 flex-col items-center">
                    <motion.div
                      animate={{ y: [0, -3, 0] }}
                      transition={{ duration: 1.5, delay: i * 0.3, repeat: Infinity }}
                    >
                      <ArrowRight className="h-4 w-4 -rotate-90 text-muted-foreground/40" />
                    </motion.div>
                  </div>

                  <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br shadow-md transition-transform duration-300 group-hover:scale-110', color)}>
                    <Icon className="h-5 w-5 text-white" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground leading-snug">{name}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{role}</p>
                  </div>
                </motion.div>
              </AnimatedSection>
            ))}
          </div>
        </div>

        {/* Bottom stat row */}
        <AnimatedSection delay={0.3} className="mt-16">
          <div className="grid grid-cols-2 gap-4 rounded-3xl border border-border/60 bg-card p-6 md:grid-cols-4">
            {[
              { value: '5×', label: 'Faster than manual review' },
              { value: '99%', label: 'Clause extraction accuracy' },
              { value: '<30s', label: 'Average processing time' },
              { value: '50+', label: 'Insurance types supported' },
            ].map(({ value, label }) => (
              <div key={label} className="flex flex-col items-center gap-1 text-center">
                <span className="text-3xl font-extrabold text-gradient">{value}</span>
                <span className="text-sm text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        </AnimatedSection>
      </div>
    </section>
  );
}
