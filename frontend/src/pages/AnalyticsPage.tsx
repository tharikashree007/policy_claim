import { motion } from 'framer-motion';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { analyticsService } from '@/services/analytics.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: '1px solid hsl(var(--border))',
  background: 'hsl(var(--card))',
  color: 'hsl(var(--foreground))',
};
const AXIS_STYLE = { fontSize: 11, fill: 'hsl(var(--muted-foreground))' };

const MOCK_CLAIM_PROGRESS = [
  { month: 'Jun', submitted: 2, approved: 1, rejected: 0 },
  { month: 'Jul', submitted: 3, approved: 2, rejected: 1 },
  { month: 'Aug', submitted: 1, approved: 3, rejected: 0 },
  { month: 'Sep', submitted: 4, approved: 1, rejected: 1 },
  { month: 'Oct', submitted: 2, approved: 4, rejected: 0 },
  { month: 'Nov', submitted: 3, approved: 2, rejected: 1 },
];

const MOCK_COVERAGE = [
  { type: 'Health', value: 500000, color: '#3b82f6' },
  { type: 'Auto',   value: 800000, color: '#8b5cf6' },
  { type: 'Home',   value: 1500000, color: '#10b981' },
  { type: 'Life',   value: 2000000, color: '#f59e0b' },
];

const MOCK_RISK = [
  { level: 'Low Risk',    count: 2, fill: '#10b981' },
  { level: 'Medium Risk', count: 1, fill: '#f59e0b' },
  { level: 'High Risk',   count: 1, fill: '#ef4444' },
];

const MOCK_EXPIRY = [
  { month: 'Dec 24', expiring: 1 },
  { month: 'Jan 25', expiring: 0 },
  { month: 'Feb 25', expiring: 0 },
  { month: 'Mar 25', expiring: 2 },
  { month: 'Apr 25', expiring: 0 },
  { month: 'May 25', expiring: 1 },
];

const MOCK_DEADLINES = [
  { name: 'Survey – CL-042',      days: 1,  fill: '#ef4444' },
  { name: 'Appeal – CL-018',      days: 3,  fill: '#ef4444' },
  { name: 'Premium – SH',         days: 5,  fill: '#f59e0b' },
  { name: 'Doc Upload – CL-038',  days: 7,  fill: '#f59e0b' },
  { name: 'Renewal – LIC',        days: 20, fill: '#10b981' },
];

function ChartCard({
  title, sub, children, isLoading,
}: {
  title: string; sub?: string; children: React.ReactNode; isLoading?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-52" /> : children}
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage() {
  const { t, isTamil } = useLanguage();
  const a = t.analytics;

  const { data: analyticsData, isLoading } = useQuery({
    queryKey: ['analytics-data'],
    queryFn: analyticsService.getAnalyticsData,
    retry: false,
  });

  const claimData = analyticsData?.claim_progress ?? MOCK_CLAIM_PROGRESS;
  const coverageData = analyticsData?.coverage_distribution?.length
    ? analyticsData.coverage_distribution
    : MOCK_COVERAGE;

  // Risk labels translated
  const riskData = MOCK_RISK.map(r => ({
    ...r,
    level: r.level === 'Low Risk'
      ? (isTamil ? 'குறைந்த ஆபத்து' : 'Low Risk')
      : r.level === 'Medium Risk'
      ? (isTamil ? 'நடுத்தர ஆபத்து' : 'Medium Risk')
      : (isTamil ? 'அதிக ஆபத்து' : 'High Risk'),
  }));

  // Recharts series labels translated
  const seriesLabels = isTamil
    ? { submitted: 'சமர்பிக்கப்பட்டவை', approved: 'அங்கீகரிக்கப்பட்டவை', rejected: 'நிராகரிக்கப்பட்டவை', expiring: 'காலாவதியாகும்', days: 'நாட்கள்' }
    : { submitted: 'Submitted', approved: 'Approved', rejected: 'Rejected', expiring: 'Expiring', days: 'Days' };

  const summaryCards = [
    { label: a.totalCoverage,  value: '₹48.0L', sub: a.totalCoverageSub,  color: 'text-brand-500' },
    { label: a.claimsSuccess,  value: '75%',    sub: a.claimsSuccessSub,  color: 'text-emerald-500' },
    { label: a.avgRisk,        value: '40',     sub: a.avgRiskSub,        color: 'text-amber-500' },
    { label: a.renewalsDue,    value: '2',      sub: a.renewalsDueSub,    color: 'text-rose-500' },
  ];

  const coverageUtil = [
    { label: 'Star Health', used: 42000,  total: 500000,  color: '#3b82f6' },
    { label: 'HDFC ERGO',   used: 45000,  total: 800000,  color: '#8b5cf6' },
    { label: 'LIC Life',    used: 0,      total: 2000000, color: '#f59e0b' },
    { label: 'Bajaj Home',  used: 0,      total: 1500000, color: '#10b981' },
  ];

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-foreground">{a.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{a.subtitle}</p>
      </motion.div>

      {/* Summary row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {summaryCards.map(({ label, value, sub, color }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className="p-5">
              <p className={`text-3xl font-black ${color}`}>{value}</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{label}</p>
              <p className="text-xs text-muted-foreground">{sub}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts grid */}
      <div className="grid gap-6 lg:grid-cols-2">

        {/* Claim Activity */}
        <ChartCard title={a.claimActivity} sub={a.claimActivitySub} isLoading={isLoading}>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={claimData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                {[['sub', '#3b82f6'], ['app', '#10b981']].map(([k, c]) => (
                  <linearGradient key={k} id={`g${k}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={c} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={c} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <XAxis dataKey="month" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ stroke: 'hsl(var(--border))' }} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="submitted" stroke="#3b82f6" strokeWidth={2} fill="url(#gsub)" name={seriesLabels.submitted} />
              <Area type="monotone" dataKey="approved"  stroke="#10b981" strokeWidth={2} fill="url(#gapp)" name={seriesLabels.approved} />
              <Area type="monotone" dataKey="rejected"  stroke="#ef4444" strokeWidth={2} fill="none"        name={seriesLabels.rejected} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Coverage Distribution */}
        <ChartCard title={a.coverageDistribution} sub={a.coverageDistSub} isLoading={isLoading}>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={coverageData}
                cx="50%" cy="50%"
                innerRadius={60} outerRadius={90}
                dataKey="value"
                nameKey="type"
                strokeWidth={2}
                stroke="hsl(var(--background))"
              >
                {coverageData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => [`₹${(v / 100000).toFixed(1)}L`, '']} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Risk Distribution */}
        <ChartCard title={a.riskDistribution} sub={a.riskDistSub}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={riskData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <XAxis dataKey="level" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="count" radius={[8, 8, 0, 0]} name={isTamil ? 'பாலிசிகள்' : 'Policies'}>
                {riskData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Upcoming Deadlines */}
        <ChartCard title={a.upcomingDeadlines} sub={a.upcomingDeadlinesSub}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={MOCK_DEADLINES} layout="vertical" margin={{ top: 4, right: 40, left: 0, bottom: 0 }}>
              <XAxis type="number" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={AXIS_STYLE} axisLine={false} tickLine={false} width={130} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => [`${v} ${isTamil ? 'நாட்கள்' : 'days'}`, '']} />
              <Bar dataKey="days" radius={[0, 8, 8, 0]} name={seriesLabels.days}>
                {MOCK_DEADLINES.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Policy Expiry Timeline */}
        <ChartCard title={a.expiryTimeline} sub={a.expiryTimelineSub} isLoading={isLoading}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={MOCK_EXPIRY} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <XAxis dataKey="month" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="expiring" fill="#3b82f6" radius={[8, 8, 0, 0]} name={seriesLabels.expiring} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Coverage Utilisation */}
        <ChartCard title={a.coverageUtilisation} sub={a.coverageUtilSub}>
          <div className="space-y-4">
            {coverageUtil.map(({ label, used, total, color }) => (
              <div key={label} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-foreground font-medium">{label}</span>
                  <span className="text-muted-foreground">
                    ₹{(used / 100000).toFixed(1)}L / ₹{(total / 100000).toFixed(0)}L
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${(used / total) * 100}%`, background: color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

      </div>
    </div>
  );
}
