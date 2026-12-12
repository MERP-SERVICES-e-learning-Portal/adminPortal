import type { AssignmentStatus, CourseStatus, LessonStatus } from '@/lib/status';
import type { Course } from '@/data/courses';
import type { CertificateRecord } from '@/data/certificates';

export type Role = 'student' | 'admin';
export type AdminLevel = 'admin' | 'super_admin';

export type User = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  adminLevel?: AdminLevel;
  department?: string;
  verified: boolean;
  active: boolean;
  createdAt: string;
  phone?: string;
  bio?: string;
  prefs?: { emailFeedback: boolean; emailDeadlines: boolean; emailLive: boolean };
};

export type PaymentStatus = 'success' | 'failed' | 'pending' | 'refunded';

export type Payment = {
  ref: string;
  userId: string;
  courseId: string;
  amount: number;
  provider: 'Paystack' | 'Flutterwave';
  status: PaymentStatus;
  createdAt: string;
  refund?: { at: string; reason: string; accessRemoved: boolean; by: string };
};

export type AuditAction =
  | 'review.approved'
  | 'review.revision'
  | 'certificate.revoked'
  | 'certificate.reinstated'
  | 'certificate.issued'
  | 'course.created'
  | 'course.updated'
  | 'course.price'
  | 'course.status'
  | 'user.deactivated'
  | 'user.activated'
  | 'payment.refunded'
  | 'live.scheduled'
  | 'live.updated'
  | 'live.cancelled'
  | 'live.recording'
  | 'settings.updated'
  | 'company.onboarded'
  | 'company.status'
  | 'email.campaign_sent';

export type AuditEntry = {
  id: string;
  at: string;
  actor: string;
  action: AuditAction;
  target: string;
  detail?: string;
  link?: string;
};

export type Enrolment = {
  userId: string;
  courseId: string;
  enrolledAt: string;
  paymentRef: string;
};

export type FileMeta = { name: string; size: number; type: string };
export type Draft = { text: string; links: string[]; files: FileMeta[] };
export type Review = {
  score: number;
  maxScore: number;
  feedback: string;
  decision: 'approved' | 'revision';
  reviewedAt: string;
  reviewer: string;
};

export type Submission = {
  id: string;
  userId: string;
  courseId: string;
  activityId: string;
  attempt: number;
  text: string;
  links: string[];
  files: FileMeta[];
  submittedAt: string;
  late: boolean;
  review?: Review;
};

export type LessonRecord = { pos: number; max: number; dur: number; status: LessonStatus; updatedAt: string };
export type TaskRecord = { status: AssignmentStatus; startedAt?: string; draft?: Draft; updatedAt: string };
export type QuizRecord = { score: number; total: number; passed: boolean; at: string; attempts: number };

export type NotificationKind =
  | 'feedback'
  | 'revision'
  | 'approved'
  | 'deadline'
  | 'live'
  | 'purchase'
  | 'certificate'
  | 'submission'
  | 'task'
  | 'registration'
  | 'payment';

export type AppNotification = {
  id: string;
  to: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link?: string;
  createdAt: string;
  read: boolean;
};

export type LiveClass = {
  id: string;
  courseId: string;
  activityId?: string;
  title: string;
  description: string;
  startsAt: string;
  mins: number;
  link: string;
  host: string;
  status: 'scheduled' | 'cancelled';
  recording?: boolean;
  recordingUrl?: string;
};

export type Settings = {
  progression: 'sequential' | 'open';
  latePolicy: 'allow' | 'block';
  deadlineDays: number;
  requireAllLessons: boolean;
  minScore: number;
  certTitle: string;
  issuer: string;
  signatory: string;
  signatoryRole: string;
  platformName: string;
  supportEmail: string;
  emailNotifications: boolean;
  emailSenderName: string;
  emailReplyTo: string;
  requireAdminOtp: boolean;
};

export type CompanyStatus = 'pending_review' | 'approved' | 'active' | 'suspended';
export type OnboardingKind = 'corporate' | 'individual';

export type CompanyPartner = {
  id: string;
  kind: OnboardingKind;
  name: string;
  industry: string;
  registrationId?: string;
  contactName: string;
  contactRole: string;
  email: string;
  phone: string;
  seatsRequested: number;
  courseIds: string[];
  preferredCohort: string;
  notes?: string;
  status: CompanyStatus;
  consentAcceptedAt: string;
  submittedAt: string;
  referenceCode: string;
};

export type OnboardingInvite = {
  id: string;
  token: string;
  kind: OnboardingKind;
  label: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  usedCount: number;
};

export type EmailCampaignCategory = 'newsletter' | 'new_month' | 'management' | 'announcement';
export type EmailAudience = 'management' | 'companies' | 'students' | 'instructors' | 'custom';

export type EmailCampaign = {
  id: string;
  category: EmailCampaignCategory;
  audience: EmailAudience;
  audienceLabel: string;
  recipientCount: number;
  subject: string;
  greeting: string;
  body: string;
  sentBy: string;
  sentAt: string;
  status: 'sent' | 'scheduled';
};

export type StoreState = {
  courses: Course[];
  users: User[];
  sessionUserId: string | null;
  pendingOtpEmail: string | null;
  pendingEmail: string | null;
  resetEmail: string | null;
  payments: Payment[];
  enrolments: Enrolment[];
  lessons: Record<string, LessonRecord>;
  tasks: Record<string, TaskRecord>;
  quizzes: Record<string, QuizRecord>;
  submissions: Submission[];
  notifications: AppNotification[];
  certificates: CertificateRecord[];
  liveClasses: LiveClass[];
  companies: CompanyPartner[];
  onboardingInvites: OnboardingInvite[];
  emailCampaigns: EmailCampaign[];
  recent: Record<string, { activityId: string; at: string }[]>;
  settings: Settings;
  audit: AuditEntry[];
  remindersSent: string[];
  liveReminders: Record<string, string[]>;
};

export type ApiResult<T = void> = { ok: true; data?: T } | { ok: false; error: string };
export type { CourseStatus };
