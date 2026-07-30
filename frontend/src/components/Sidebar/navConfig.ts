import {
  LayoutDashboard,
  Shield,
  FileText,
  AlertTriangle,
  Bell,
  MessageSquare,
  Settings,
  HelpCircle,
  Scale,
  BarChart3,
} from 'lucide-react';
import type { NavItem } from '@/types';

export const mainNavItems: NavItem[] = [
  { label: 'Dashboard',      href: '/dashboard',       icon: LayoutDashboard, navKey: 'dashboard' },
  { label: 'My Policies',    href: '/policies',         icon: Shield,          navKey: 'myPolicies' },
  { label: 'Claims',         href: '/claims',           icon: FileText,        navKey: 'claims' },
  { label: 'Legal Notices',  href: '/legal',            icon: Scale,           navKey: 'legalNotices' },
  { label: 'Reminders',      href: '/reminders',        icon: Bell,            navKey: 'reminders' },
  { label: 'AI Assistant',   href: '/chat',             icon: MessageSquare,   navKey: 'aiAssistant' },
  { label: 'Analytics',      href: '/analytics',        icon: BarChart3,       navKey: 'analytics' },
];

export const bottomNavItems: NavItem[] = [
  { label: 'Settings', href: '/settings', icon: Settings, navKey: 'settings' },
  { label: 'Help',     href: '/help',     icon: HelpCircle, navKey: 'help' },
];
