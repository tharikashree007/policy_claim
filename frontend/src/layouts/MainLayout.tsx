import { Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Navbar } from '@/components/Navbar/Navbar';
import { Sidebar } from '@/components/Sidebar/Sidebar';
import { Footer } from '@/components/Footer/Footer';
import { cn } from '@/utils/cn';

interface MainLayoutProps {
  withSidebar?: boolean;
  compactFooter?: boolean;
  withNav?: boolean;
  withFooter?: boolean;
  className?: string;
}

export function MainLayout({
  withSidebar = true,
  compactFooter = true,
  withNav = true,
  withFooter = true,
  className,
}: MainLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground antialiased">
      {withNav && <Navbar />}

      <div className="flex flex-1 overflow-hidden">
        {withSidebar && <Sidebar />}

        <motion.main
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className={cn('flex flex-1 flex-col overflow-auto', className)}
        >
          <Outlet />
        </motion.main>
      </div>

      {withFooter && <Footer compact={compactFooter} />}
    </div>
  );
}
