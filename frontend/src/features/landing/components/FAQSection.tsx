import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AnimatedSection } from './AnimatedSection';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';

const faqs = [
  {
    question: 'What types of insurance policies does PolicyGuard support?',
    answer:
      'PolicyGuard supports all major insurance types including health, auto, home, life, disability, commercial general liability, professional liability (E&O), cyber liability, and umbrella policies. If your policy is in PDF format, we can analyze it.',
  },
  {
    question: 'How secure is my policy data?',
    answer:
      'Your documents are encrypted in transit and at rest using AES-256. We are SOC 2 Type II certified and GDPR compliant. You can also enable zero data retention mode, which permanently deletes your files immediately after analysis.',
  },
  {
    question: 'How accurate is the AI analysis?',
    answer:
      'Our multi-agent system achieves 99% clause extraction accuracy benchmarked against human reviewers. All answers include source citations pointing to the exact page and section in your policy so you can verify every claim.',
  },
  {
    question: 'How does the multi-agent system work?',
    answer:
      'Unlike single-model tools, PolicyGuard uses five specialized AI agents: an Orchestrator, an Extraction Agent, a Legal Analysis Agent, an Exclusion Agent, and a Risk Assessment Agent. They work in parallel, each focused on a specific dimension of your policy, and the Orchestrator synthesizes their findings into a coherent, accurate report.',
  },
  {
    question: 'Can I use PolicyGuard for claim filing?',
    answer:
      'Absolutely. Ask questions like "What documents do I need for a water damage claim?" or "What is my claim limit for theft?" and PolicyGuard will walk you through exactly what your policy says, what documentation is required, and what payout to expect.',
  },
  {
    question: 'Is there an API for businesses?',
    answer:
      'Yes. We offer a REST API for insurance brokers, law firms, and enterprise teams who want to embed PolicyGuard analysis into their own workflows. Contact us for enterprise pricing and API documentation.',
  },
  {
    question: 'What if I have multiple policies?',
    answer:
      'PolicyGuard supports multi-policy sessions. You can upload several policies in one session and ask cross-policy questions — like "which of my policies covers flood damage?" or "where are my coverage gaps?"',
  },
  {
    question: 'Do I need an account to try it?',
    answer:
      'You can access a limited demo without signing up. For full policy uploads, conversation history, and saved sessions, a free account is required. No credit card needed.',
  },
];

interface FAQItemProps {
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
  index: number;
}

function FAQItem({ question, answer, isOpen, onToggle, index }: FAQItemProps) {
  return (
    <AnimatedSection delay={index * 0.05}>
      <div
        className={cn(
          'rounded-2xl border transition-all duration-200',
          isOpen
            ? 'border-brand-500/30 bg-brand-500/5 dark:bg-brand-500/8 shadow-sm'
            : 'border-border/60 bg-card hover:border-border',
        )}
      >
        <button
          onClick={onToggle}
          className="flex w-full items-start justify-between gap-4 px-6 py-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
          aria-expanded={isOpen}
        >
          <span className={cn('font-medium transition-colors', isOpen ? 'text-brand-600 dark:text-brand-400' : 'text-foreground')}>
            {question}
          </span>
          <motion.span
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="mt-0.5 shrink-0"
          >
            <ChevronDown
              className={cn(
                'h-5 w-5 transition-colors',
                isOpen ? 'text-brand-500' : 'text-muted-foreground',
              )}
            />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="content"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <p className="px-6 pb-5 text-sm leading-relaxed text-muted-foreground">
                {answer}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatedSection>
  );
}

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const { t } = useLanguage();

  return (
    <section id="faq" className="relative px-6 py-24">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-muted/20 to-transparent" aria-hidden />

      <div className="relative mx-auto max-w-3xl">
        {/* Header */}
        <AnimatedSection className="mb-12 text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
            {t.landing.faq.tag}
          </span>
          <h2 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
            {t.landing.faq.title}
          </h2>
          <p className="mx-auto mt-4 text-lg text-muted-foreground">
            {t.landing.faq.subtitle}
          </p>
        </AnimatedSection>

        {/* FAQ list */}
        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <FAQItem
              key={faq.question}
              index={i}
              question={faq.question}
              answer={faq.answer}
              isOpen={openIndex === i}
              onToggle={() => setOpenIndex(openIndex === i ? null : i)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
