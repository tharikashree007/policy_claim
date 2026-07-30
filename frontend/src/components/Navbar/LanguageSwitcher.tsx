import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { Tooltip } from '@/components/ui/Tooltip';
import { cn } from '@/utils/cn';

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();

  return (
    <Tooltip content={language === 'en' ? 'Switch to Tamil' : 'Switch to English'}>
      <button
        onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
        aria-label="Toggle language"
        className={cn(
          'relative flex h-9 w-16 items-center rounded-xl border border-border/60 bg-muted/50 px-1',
          'transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        )}
      >
        {/* Sliding pill */}
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className={cn(
            'absolute h-7 w-7 rounded-lg bg-background shadow-sm border border-border/40',
            language === 'en' ? 'left-1' : 'left-[calc(100%-2rem)]',
          )}
        />
        {/* Labels */}
        <span className={cn('relative z-10 flex-1 text-center text-[10px] font-bold transition-colors', language === 'en' ? 'text-foreground' : 'text-muted-foreground')}>
          EN
        </span>
        <span className={cn('relative z-10 flex-1 text-center text-[10px] font-bold transition-colors', language === 'ta' ? 'text-foreground' : 'text-muted-foreground')}>
          த
        </span>
      </button>
    </Tooltip>
  );
}
