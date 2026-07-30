import { Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/Navbar/ThemeToggle';
import { Footer } from '@/components/Footer/Footer';

/**
 * Centred card layout for auth pages (Login / Register / Reset).
 * Features a decorative gradient background with a floating card.
 */
export function AuthLayout() {
  return (
    <div className="relative flex min-h-screen flex-col bg-background">
      {/* ── Decorative background gradient blobs ──────────────────────── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -left-40 -top-40 h-[600px] w-[600px] rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/5" />
        <div className="absolute -right-40 top-1/3 h-[400px] w-[400px] rounded-full bg-violet-500/10 blur-3xl dark:bg-violet-500/5" />
      </div>

      {/* ── Minimal top bar ───────────────────────────────────────────── */}
      <header className="relative z-10 flex h-14 items-center justify-between px-6">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 shadow-sm">
            <Shield className="h-3.5 w-3.5 text-white" />
          </span>
          <span className="text-sm font-semibold text-foreground">
            Policy<span className="text-brand-500">Lens</span>
          </span>
        </Link>
        <ThemeToggle />
      </header>

      {/* ── Centred content ───────────────────────────────────────────── */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="w-full max-w-md"
        >
          <Outlet />
        </motion.div>
      </main>

      <Footer compact className="relative z-10" />
    </div>
  );
}
