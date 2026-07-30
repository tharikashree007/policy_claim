import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Menu, X, Upload, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/Navbar/ThemeToggle';
import { LanguageSwitcher } from '@/components/Navbar/LanguageSwitcher';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils/cn';

function scrollToSection(href: string) {
  if (href.startsWith('#')) {
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }
}

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t, isTamil } = useLanguage();

  const navLinks = [
    { label: isTamil ? 'அம்சங்கள்' : 'Features', href: '#features' },
    { label: isTamil ? 'எப்படி இயங்குகிறது' : 'How It Works', href: '#how-it-works' },
    { label: isTamil ? 'பல-முகவர் AI' : 'Multi-Agent AI', href: '#multi-agent' },
    { label: isTamil ? 'தொழில்நுட்பம்' : 'Technology', href: '#technology' },
    { label: isTamil ? 'அடிக்கடி கேட்கப்படும் கேள்விகள்' : 'FAQ', href: '#faq' },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  return (
    <>
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-all duration-300',
          scrolled
            ? 'border-b border-border/50 bg-background/85 backdrop-blur-xl shadow-sm'
            : 'bg-transparent',
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          {/* Logo */}
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-md shadow-brand-500/30">
              <Shield className="h-4 w-4 text-white" />
            </span>
            <span className="font-bold tracking-tight text-foreground">
              Policy<span className="text-brand-500">Guard</span>
            </span>
          </Link>

          {/* Desktop nav links */}
          <nav className="hidden items-center gap-1 lg:flex">
            {navLinks.map(({ label, href }) => (
              <button
                key={label}
                onClick={() => scrollToSection(href)}
                className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Desktop right actions */}
          <div className="hidden items-center gap-2 lg:flex">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link to="/auth/login">{t.nav.signIn}</Link>
            </Button>
            <Button size="sm" asChild className="rounded-xl">
              <Link to="/policies/upload">
                <Upload className="h-3.5 w-3.5" />
                {t.nav.uploadPolicy}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {/* Mobile right */}
          <div className="flex items-center gap-2 lg:hidden">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle mobile menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </motion.header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-x-0 top-16 z-40 border-b border-border bg-background/95 px-6 py-6 backdrop-blur-xl lg:hidden"
        >
          <nav className="flex flex-col gap-1">
            {navLinks.map(({ label, href }) => (
              <button
                key={label}
                onClick={() => { scrollToSection(href); setMobileOpen(false); }}
                className="rounded-xl px-4 py-3 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="mt-6 flex flex-col gap-3 border-t border-border pt-6">
            <Button variant="outline" asChild className="rounded-xl">
              <Link to="/auth/login" onClick={() => setMobileOpen(false)}>{t.nav.signIn}</Link>
            </Button>
            <Button asChild className="rounded-xl">
              <Link to="/policies/upload" onClick={() => setMobileOpen(false)}>
                <Upload className="h-4 w-4" />
                {t.nav.uploadPolicy}
              </Link>
            </Button>
          </div>
        </motion.div>
      )}
    </>
  );
}
