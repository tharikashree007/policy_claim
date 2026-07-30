import React from 'react';

// ─── User & Auth ─────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar?: string;
  created_at: string;
}

export interface AuthTokens {
  access_token: string;
  token_type: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  full_name: string;
}

// ─── Chat & Sessions ──────────────────────────────────────────────────────────

export type MessageRole = 'user' | 'assistant' | 'system';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  created_at: string;
  sources?: Source[];
  agent?: string;
}

export interface Source {
  document_name: string;
  page?: number;
  excerpt?: string;
  relevance_score?: number;
}

export interface ChatSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  document_count?: number;
  policy_id?: string;
}

export interface SendMessagePayload {
  session_id: string;
  content: string;
  language?: 'en' | 'ta';
}

// ─── Policy ──────────────────────────────────────────────────────────────────

export type PolicyType =
  | 'health'
  | 'auto'
  | 'home'
  | 'life'
  | 'commercial'
  | 'liability'
  | 'travel'
  | 'other';

export type PolicyStatus = 'active' | 'expired' | 'expiring_soon' | 'pending' | 'cancelled';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface Policy {
  id: string;
  session_id: string;
  name: string;
  insurer: string;
  policy_number: string;
  policy_type: PolicyType;
  status: PolicyStatus;
  coverage_amount: number;
  premium_amount: number;
  premium_frequency: 'monthly' | 'quarterly' | 'semi-annual' | 'annual';
  start_date: string;
  expiry_date: string;
  nominee?: string;
  risk_level: RiskLevel;
  document_id?: string;
  created_at: string;
  updated_at: string;
  summary?: string;
  key_benefits?: string[];
  exclusions?: string[];
  important_clauses?: PolicyClause[];
}

export interface PolicyClause {
  clause_number: string;
  title: string;
  description: string;
  is_important?: boolean;
}

export interface PolicyAnalysis {
  policy_id: string;
  summary: string;
  coverage_highlights: string[];
  exclusions: string[];
  key_benefits: string[];
  important_clauses: PolicyClause[];
  risk_assessment: RiskAssessment;
  recommendations: string[];
}

export interface RiskAssessment {
  overall_risk: RiskLevel;
  risk_factors: { factor: string; level: RiskLevel; description: string }[];
  risk_score: number;
}

// ─── Claims ───────────────────────────────────────────────────────────────────

export type ClaimStatus =
  | 'draft'
  | 'accident_reported'
  | 'documents_uploaded'
  | 'survey_scheduled'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'appeal_submitted'
  | 'appeal_approved'
  | 'closed';

export interface Claim {
  id: string;
  policy_id: string;
  claim_number: string;
  title: string;
  description: string;
  status: ClaimStatus;
  claim_amount?: number;
  approved_amount?: number;
  incident_date: string;
  incident_location?: string;
  reported_date: string;
  risk_score?: number;
  estimated_completion?: string;
  rejection_reason?: string;
  required_documents: ClaimDocument[];
  timeline: ClaimTimelineEvent[];
  created_at: string;
  updated_at: string;
}

export interface ClaimDocument {
  id: string;
  name: string;
  type: string;
  status: 'pending' | 'uploaded' | 'verified' | 'rejected';
  required: boolean;
  uploaded_at?: string;
}

export interface ClaimTimelineEvent {
  id: string;
  stage: ClaimStatus;
  title: string;
  description: string;
  timestamp: string;
  actor?: string;
}

export interface AccidentReport {
  what_happened: string;
  when: string;
  where: string;
  photos?: File[];
  fir_document?: File;
  driving_license?: File;
  rc_book?: File;
  insurance_copy?: File;
}

export interface ClaimAnalysis {
  coverage_analysis: string;
  claim_eligibility: 'eligible' | 'ineligible' | 'partial' | 'review_needed';
  eligibility_reason: string;
  required_documents: string[];
  risk_assessment: RiskAssessment;
  claim_guidance: string[];
  estimated_amount?: number;
}

export interface RejectionAnalysis {
  summary: string;
  rejection_reasons: string[];
  referenced_clauses: PolicyClause[];
  missing_documents: string[];
  risk_analysis: string;
  appeal_suggestions: string[];
  recommended_next_steps: string[];
}

// ─── Legal Notices ────────────────────────────────────────────────────────────

export type LegalNoticeType = 'court_notice' | 'legal_notice' | 'arbitration' | 'demand_letter' | 'other';

export interface LegalNotice {
  id: string;
  policy_id?: string;
  title: string;
  notice_type: LegalNoticeType;
  received_date: string;
  deadline?: string;
  status: 'pending' | 'reviewed' | 'action_required' | 'resolved';
  document_id?: string;
  analysis?: LegalNoticeAnalysis;
  created_at: string;
}

export interface LegalNoticeAnalysis {
  summary: string;
  important_dates: { label: string; date: string }[];
  deadlines: { label: string; date: string; urgency: RiskLevel }[];
  required_actions: string[];
  legal_references: string[];
  next_steps: string[];
  disclaimer: string;
}

// ─── Reminders ────────────────────────────────────────────────────────────────

export type ReminderType =
  | 'policy_expiry'
  | 'premium_due'
  | 'survey_date'
  | 'document_submission'
  | 'appeal_deadline'
  | 'court_hearing'
  | 'renewal'
  | 'custom';

export type ReminderUrgency = 'green' | 'yellow' | 'red';

export interface Reminder {
  id: string;
  policy_id?: string;
  claim_id?: string;
  title: string;
  description: string;
  reminder_type: ReminderType;
  due_date: string;
  urgency: ReminderUrgency;
  is_read: boolean;
  is_dismissed: boolean;
  created_at: string;
}

// ─── Timeline ─────────────────────────────────────────────────────────────────

export type TimelineEventType =
  | 'policy_uploaded'
  | 'premium_paid'
  | 'accident_reported'
  | 'claim_submitted'
  | 'survey_scheduled'
  | 'documents_uploaded'
  | 'claim_approved'
  | 'claim_rejected'
  | 'appeal_submitted'
  | 'court_notice_uploaded'
  | 'policy_renewed'
  | 'ai_analysis'
  | 'reminder_set';

export interface TimelineEvent {
  id: string;
  policy_id?: string;
  claim_id?: string;
  event_type: TimelineEventType;
  title: string;
  description: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
  icon_color?: string;
}

// ─── Notifications ────────────────────────────────────────────────────────────

export type NotificationType =
  | 'policy_expiry'
  | 'premium_due'
  | 'survey_scheduled'
  | 'claim_approved'
  | 'claim_rejected'
  | 'missing_document'
  | 'appeal_deadline'
  | 'ai_insight'
  | 'system';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  action_href?: string;
  policy_id?: string;
  claim_id?: string;
}

// ─── Documents / Upload ───────────────────────────────────────────────────────

export interface Document {
  id: string;
  filename: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
  session_id: string;
  status: 'processing' | 'ready' | 'error';
}

// ─── Analytics ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  total_policies: number;
  active_claims: number;
  upcoming_deadlines: number;
  risk_alerts: number;
  expiring_policies: number;
  pending_documents: number;
}

export interface AnalyticsData {
  claim_progress: { month: string; submitted: number; approved: number; rejected: number }[];
  coverage_distribution: { type: string; value: number; color: string }[];
  risk_distribution: { level: string; count: number; color: string }[];
  policy_expiry_timeline: { month: string; expiring: number }[];
}

// ─── API Generic ─────────────────────────────────────────────────────────────

export interface ApiError {
  detail: string;
  status_code?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// ─── Theme / Language ─────────────────────────────────────────────────────────

export type ThemeMode = 'light' | 'dark' | 'system';
export type Language = 'en' | 'ta';

// ─── Sidebar ─────────────────────────────────────────────────────────────────

export interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: string | number;
  navKey?: 'dashboard' | 'myPolicies' | 'claims' | 'legalNotices' | 'reminders' | 'aiAssistant' | 'analytics' | 'settings' | 'help';
  children?: NavItem[];
}
