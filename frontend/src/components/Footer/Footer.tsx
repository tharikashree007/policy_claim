import { Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Separator } from '@/components/ui/Separator';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';

interface FooterProps {
  className?: string;
  compact?: boolean;
}

export function Footer({ className, compact }: FooterProps) {
  const { t } = useLanguage();

  const footerLinks = [
    { label: 'Privacy', href: '/privacy' },
    { label: 'Terms', href: '/terms' },
    { label: t.nav.help, href: '/help' },
  ];

  if (compact) {
    return (
      <footer className={cn('flex items-center justify-between px-6 py-3 text-xs text-muted-foreground', className)}>
        <span>© {new Date().getFullYear()} PolicyGuard AI</span>
        <div className="flex gap-4">
          {footerLinks.map(({ label, href }) => (
            <Link key={href} to={href} className="transition-colors hover:text-foreground">
              {label}
            </Link>
          ))}
        </div>
      </footer>
    );
  }

  return (
    <footer className={cn('mt-auto border-t border-border/50 bg-background/80 backdrop-blur-xl', className)}>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
          <Link to="/" className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-md shadow-brand-500/30">
              <Shield className="h-4 w-4 text-white" />
            </span>
            <span className="font-semibold text-foreground">
              Policy<span className="text-brand-500">Lens</span>{' '}
              <span className="text-muted-foreground font-normal text-sm">AI</span>
            </span>
          </Link>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {footerLinks.map(({ label, href }) => (
              <Link key={href} to={href} className="transition-colors hover:text-foreground">
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <Separator className="my-6" />
        <p className="text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} PolicyGuard AI. {t.footer.tagline}
        </p>
      </div>
    </footer>
  );
}
