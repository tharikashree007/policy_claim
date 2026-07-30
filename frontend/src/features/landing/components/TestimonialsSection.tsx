import { Star, Quote } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedSection } from './AnimatedSection';
import { Avatar } from '@/components/ui/Avatar';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';

const testimonials = [
  {
    name: 'Sarah Mitchell',
    role: 'Small Business Owner',
    company: 'Bloom Bakery Co.',
    avatar: '',
    rating: 5,
    text: "I spent 3 hours trying to understand my commercial liability policy. PolicyGuard explained everything in 2 minutes with exact page references. Absolute game changer.",
    highlight: 'explained everything in 2 minutes',
  },
  {
    name: 'Dr. James Okonkwo',
    role: 'Healthcare Professional',
    company: 'Austin Regional Clinic',
    avatar: '',
    rating: 5,
    text: "When my malpractice insurer denied a claim, PolicyGuard found a clause they missed that reversed the decision. Saved me over $40,000. I can't recommend it enough.",
    highlight: 'reversed the decision',
  },
  {
    name: 'Priya Venkataraman',
    role: 'Financial Advisor',
    company: 'Meridian Wealth Partners',
    avatar: '',
    rating: 5,
    text: 'I use PolicyGuard for every client onboarding. The coverage gap analysis alone has added enormous value to my practice. My clients trust me more because of it.',
    highlight: 'coverage gap analysis',
  },
  {
    name: 'Carlos Rivera',
    role: 'Freelance Developer',
    company: 'Freelancer',
    avatar: '',
    rating: 5,
    text: "As a freelancer, understanding my disability and health policies was a nightmare. PolicyGuard made it actually enjoyable. I know exactly what I'm covered for now.",
    highlight: 'actually enjoyable',
  },
  {
    name: 'Amara Diallo',
    role: 'Insurance Broker',
    company: 'Nationwide Insurance',
    avatar: '',
    rating: 5,
    text: 'I use this to prep for client meetings. The multi-agent analysis catches things that even experienced brokers miss. It makes me look like a genius.',
    highlight: 'things that even experienced brokers miss',
  },
  {
    name: 'Thomas Henriksen',
    role: 'Real Estate Investor',
    company: 'Nordic Capital Group',
    avatar: '',
    rating: 5,
    text: 'Managing policies across 30 properties was a spreadsheet nightmare. PolicyGuard gives me a unified view and flags anything that could expose me to risk.',
    highlight: 'unified view',
  },
];

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: rating }).map((_, i) => (
        <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      ))}
    </div>
  );
}

function highlightText(text: string, highlight: string) {
  const parts = text.split(highlight);
  return (
    <>
      {parts[0]}
      <span className="font-semibold text-foreground">{highlight}</span>
      {parts[1]}
    </>
  );
}

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};
const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55 } },
};

export function TestimonialsSection() {
  const { t } = useLanguage();

  const trustBadges = [
    t.landing.testimonials.rating,
    t.landing.testimonials.count,
    t.landing.testimonials.soc,
    t.landing.testimonials.gdpr,
  ];

  return (
    <section id="testimonials" className="relative px-6 py-24">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/5 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl">
        {/* Header */}
        <AnimatedSection className="mb-16 text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
            {t.landing.testimonials.tag}
          </span>
          <h2 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
            {t.landing.testimonials.title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
            {t.landing.testimonials.subtitle}
          </p>
        </AnimatedSection>

        {/* Masonry-style grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {testimonials.map(({ name, role, company, rating, text, highlight }) => (
            <motion.div
              key={name}
              variants={cardVariants}
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-6 shadow-sm transition-shadow hover:shadow-lg"
            >
              {/* Quote icon */}
              <Quote className="h-6 w-6 text-brand-500/40" />

              {/* Stars */}
              <StarRating rating={rating} />

              {/* Text */}
              <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
                "{highlightText(text, highlight)}"
              </p>

              {/* Author */}
              <div className="flex items-center gap-3 border-t border-border/50 pt-4">
                <Avatar name={name} size="md" />
                <div>
                  <p className="text-sm font-semibold text-foreground">{name}</p>
                  <p className="text-xs text-muted-foreground">
                    {role} · {company}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Trust badges */}
        <AnimatedSection delay={0.2} className="mt-12">
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
            {trustBadges.map((badge) => (
              <span
                key={badge}
                className="flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-2"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {badge}
              </span>
            ))}
          </div>
        </AnimatedSection>
      </div>
    </section>
  );
}
