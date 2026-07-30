import { motion } from 'framer-motion';
import { AnimatedSection } from './AnimatedSection';
import { cn } from '@/utils/cn';

const techStack = [
  {
    category: 'AI & LLM',
    color: 'from-violet-500 to-purple-600',
    bg: 'bg-violet-500/8 dark:bg-violet-500/10',
    border: 'border-violet-500/20',
    items: [
      { name: 'OpenAI GPT-4o', desc: 'Primary LLM for reasoning and Q&A' },
      { name: 'LangChain', desc: 'Agent orchestration framework' },
      { name: 'LangGraph', desc: 'Multi-agent workflow graphs' },
      { name: 'ChromaDB', desc: 'Vector store for document embeddings' },
    ],
  },
  {
    category: 'Backend',
    color: 'from-brand-500 to-brand-700',
    bg: 'bg-brand-500/8 dark:bg-brand-500/10',
    border: 'border-brand-500/20',
    items: [
      { name: 'FastAPI', desc: 'High-performance async Python API' },
      { name: 'Python 3.11', desc: 'Core runtime environment' },
      { name: 'PostgreSQL', desc: 'Primary relational database' },
      { name: 'Redis', desc: 'Caching and session storage' },
    ],
  },
  {
    category: 'Frontend',
    color: 'from-cyan-500 to-teal-600',
    bg: 'bg-cyan-500/8 dark:bg-cyan-500/10',
    border: 'border-cyan-500/20',
    items: [
      { name: 'React 19', desc: 'UI component library' },
      { name: 'TypeScript', desc: 'Type-safe development' },
      { name: 'Tailwind CSS', desc: 'Utility-first styling' },
      { name: 'Framer Motion', desc: 'Smooth animations & transitions' },
    ],
  },
  {
    category: 'Infrastructure',
    color: 'from-amber-500 to-orange-500',
    bg: 'bg-amber-500/8 dark:bg-amber-500/10',
    border: 'border-amber-500/20',
    items: [
      { name: 'AWS / GCP', desc: 'Cloud infrastructure' },
      { name: 'Docker', desc: 'Containerized deployment' },
      { name: 'JWT Auth', desc: 'Stateless authentication' },
      { name: 'SOC 2 Type II', desc: 'Security compliance' },
    ],
  },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};
const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55 } },
};

export function TechStackSection() {
  return (
    <section id="technology" className="relative px-6 py-24">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-muted/15 to-transparent" aria-hidden />

      <div className="relative mx-auto max-w-6xl">
        {/* Header */}
        <AnimatedSection className="mb-16 text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
            Technology Stack
          </span>
          <h2 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
            Built on the{' '}
            <span className="text-gradient">best-in-class</span> stack
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
            Every layer of PolicyGuard is engineered for reliability, speed, and security at scale.
          </p>
        </AnimatedSection>

        {/* Cards */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          className="grid gap-6 md:grid-cols-2"
        >
          {techStack.map(({ category, color, bg, border, items }) => (
            <motion.div
              key={category}
              variants={cardVariants}
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              className={cn(
                'rounded-2xl border p-6 transition-shadow hover:shadow-lg',
                bg,
                border,
              )}
            >
              {/* Category header */}
              <div className="mb-5 flex items-center gap-3">
                <span className={cn('h-1 w-8 rounded-full bg-gradient-to-r', color)} />
                <h3 className="font-bold text-foreground">{category}</h3>
              </div>

              {/* Tech items */}
              <div className="grid grid-cols-2 gap-3">
                {items.map(({ name, desc }) => (
                  <div
                    key={name}
                    className="rounded-xl border border-border/50 bg-background/60 p-3 backdrop-blur-sm"
                  >
                    <p className="text-sm font-semibold text-foreground">{name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
