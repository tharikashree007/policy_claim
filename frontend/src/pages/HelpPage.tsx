import { motion } from 'framer-motion';
import { HelpCircle, MessageSquare, FileText, Shield, Phone, Mail, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';

export default function HelpPage() {
  const { isTamil } = useLanguage();

  const faqs = isTamil ? [
    { q: 'பாலிசியை எவ்வாறு பதிவேற்றுவது?', a: '"என் பாலிசிகள்" → "புதிய பாலிசி பதிவேற்று" என்பதை கிளிக் செய்து PDF கோப்பை இழுத்து விடுங்கள்.' },
    { q: 'AI அரட்டை எப்படி பயன்படுத்துவது?', a: 'பாலிசி பணியிடம் திறந்து "AI அரட்டை" தாவலை கிளிக் செய்யுங்கள். உங்கள் பாலிசி பற்றி எதையும் கேளுங்கள்.' },
    { q: 'கோரிக்கையை எவ்வாறு புகார் செய்வது?', a: 'கோரல்கள் பக்கத்திற்கு சென்று "விபத்து புகார் செய்" என்பதை கிளிக் செய்யுங்கள்.' },
    { q: 'Tamil குரல் வேலை செய்யவில்லை என்றால்?', a: 'உங்கள் சாதன அமைப்புகளில் Tamil குரலை நிறுவ வேண்டும். Windows: Settings → Time & Language → Speech. Mac: System Settings → Accessibility → Spoken Content.' },
  ] : [
    { q: 'How do I upload a policy?', a: 'Go to My Policies → Upload New Policy, then drag and drop your PDF file or click to browse.' },
    { q: 'How do I use the AI chat?', a: 'Open any Policy Workspace and click the AI Chat tab. Ask anything about your specific policy.' },
    { q: 'How do I report an accident?', a: 'Go to the Claims page and click "Report Accident" to start the guided 10-step workflow.' },
    { q: 'How do I enable Tamil voice?', a: 'Install a Tamil voice in your system settings. Windows: Settings → Time & Language → Speech. Mac: System Settings → Accessibility → Spoken Content.' },
    { q: 'Why is the AI saying "temporarily unavailable"?', a: 'You need to upload a PDF policy first before the AI can answer questions. Also make sure the backend server is running.' },
  ];

  const contacts = [
    { icon: MessageSquare, label: isTamil ? 'AI உதவியாளர்' : 'AI Assistant', href: '/chat', external: false },
    { icon: Mail, label: 'support@PolicyGuard.ai', href: 'mailto:support@PolicyGuard.ai', external: true },
    { icon: ExternalLink, label: 'Documentation', href: '/docs', external: true },
  ];

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <HelpCircle className="h-6 w-6 text-brand-500" />
          {isTamil ? 'உதவி மையம்' : 'Help Center'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isTamil ? 'PolicyGuard AI பயன்படுத்துவதற்கான வழிகாட்டி' : 'Everything you need to get started with PolicyGuard AI'}
        </p>
      </motion.div>

      {/* Quick actions */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Shield, label: isTamil ? 'பாலிசி பதிவேற்று' : 'Upload Policy', href: '/policies/upload', color: 'from-brand-500 to-brand-700' },
          { icon: MessageSquare, label: isTamil ? 'AI கேளுங்கள்' : 'Ask AI', href: '/chat', color: 'from-violet-500 to-purple-600' },
          { icon: FileText, label: isTamil ? 'கோரல் தாக்கல்' : 'File a Claim', href: '/claims', color: 'from-amber-500 to-orange-500' },
        ].map(({ icon: Icon, label, href, color }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <Link to={href}>
              <Card hover className="p-5 text-center transition-all hover:shadow-lg">
                <div className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${color} shadow-md`}>
                  <Icon className="h-6 w-6 text-white" />
                </div>
                <p className="text-sm font-semibold text-foreground">{label}</p>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle>{isTamil ? 'அடிக்கடி கேட்கப்படும் கேள்விகள்' : 'Frequently Asked Questions'}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {faqs.map(({ q, a }, i) => (
            <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }}
              className="rounded-xl border border-border/60 p-4">
              <p className="text-sm font-semibold text-foreground mb-1.5">Q: {q}</p>
              <p className="text-sm text-muted-foreground">{a}</p>
            </motion.div>
          ))}
        </CardContent>
      </Card>

      {/* Contact */}
      <Card>
        <CardHeader>
          <CardTitle>{isTamil ? 'தொடர்பு கொள்ளுங்கள்' : 'Get in Touch'}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {contacts.map(({ icon: Icon, label, href, external }) => (
            external ? (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm"><Icon className="h-4 w-4" />{label}</Button>
              </a>
            ) : (
              <Button key={label} variant="outline" size="sm" asChild>
                <Link to={href}><Icon className="h-4 w-4" />{label}</Link>
              </Button>
            )
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
