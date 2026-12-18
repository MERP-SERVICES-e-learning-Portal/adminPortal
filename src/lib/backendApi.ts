import { apiRequest, tokenStore } from '@/lib/http';

export type BackendRole = 'STUDENT' | 'INSTRUCTOR' | 'ORG_ADMIN' | 'SUPER_ADMIN';

export interface BackendUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: BackendRole;
  verificationStatus?: 'UNVERIFIED' | 'EMAIL_VERIFIED' | 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED';
  organizationId: string;
  createdAt: string;
  organization?: { name: string; slug: string };
}

export interface PendingVerificationItem {
  id: string;
  userId: string;
  documentType: string;
  documentNumber: string;
  s3DocumentKey: string;
  status: string;
  submittedAt: string;
  presignedDocumentUrl: string;
  user: { id: string; fullName: string; email: string; role: BackendRole };
}

export interface ApprovalRequestItem {
  id: string;
  organizationId: string;
  makerId: string;
  checkerId?: string | null;
  actionType:
    | 'PUBLISH_COURSE'
    | 'ARCHIVE_COURSE'
    | 'SUSPEND_USER'
    | 'CREATE_AUTOMATION_RULE'
    | 'APPROVE_USER_KYC';
  targetResourceId: string;
  payloadJson: Record<string, unknown>;
  reason?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  decisionNote?: string | null;
  createdAt: string;
  decidedAt?: string | null;
  maker?: { id: string; fullName: string; email: string; role: BackendRole };
}

export interface BackendAuditLog {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  actor?: { id: string; fullName: string; email: string; role: BackendRole } | null;
}

export interface BackendCourse {
  id: string;
  title: string;
  slug: string;
  description: string;
  status: 'DRAFT' | 'COMING_SOON' | 'PUBLISHED' | 'ARCHIVED';
  passingScore: number;
  priceCents: number;
  currency: string;
  category: string;
  thumbnailUrl?: string | null;
  version?: number;
  createdAt: string;
  modules?: Array<{
    id: string;
    title: string;
    sortOrder: number;
    unlockAfter: number;
    lessons: Array<{
      id: string;
      title: string;
      sortOrder: number;
      durationSeconds: number;
      isPreview: boolean;
    }>;
  }>;
}

export interface CourseAnalyticsSummary {
  courseId: string;
  totalEnrollments: number;
  completedCount: number;
  completionRatePct: number;
  averageProgressPct: number;
  activeLast7Days: number;
}

export interface AutomationRuleItem {
  id: string;
  courseId: string;
  trigger: string;
  actionType: string;
  configJson: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PageParams {
  page?: number;
  limit?: number;
  q?: string;
  signal?: AbortSignal;
}

function toQueryString(params?: PageParams): string {
  if (!params) return '';
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.q?.trim()) qs.set('q', params.q.trim());
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export interface DlqJobItem {
  id: string;
  name: string;
  data: Record<string, unknown>;
  timestamp: number;
}

export interface AdminDashboardSummary {
  totalStudents: number;
  verifiedStudents: number;
  pendingKycCount: number;
  pendingApprovalsCount: number;
  coursesByStatus: { draft: number; published: number; archived: number };
  totalEnrollments: number;
  completedEnrollments: number;
  completionRatePct: number;
}

export interface StudentSummaryItem {
  id: string;
  email: string;
  fullName: string;
  verificationStatus: string;
  emailVerifiedAt?: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { enrollments: number };
}

export interface CertificateRecordItem {
  id: string;
  verificationHash: string;
  pdfS3Key: string;
  issuedAt: string;
  enrollment: {
    user: { id: string; fullName: string; email: string };
    course: { id: string; title: string; slug: string };
  };
}

export interface AssessmentItem {
  id: string;
  title: string;
  type: 'QUIZ' | 'ASSIGNMENT' | 'CODE_CHALLENGE';
  passingScore: number;
  lesson: { id: string; title: string };
  _count: { submissions: number; questions: number };
}

export interface SubmissionItem {
  id: string;
  status: string;
  submittedAt: string;
  answersJson: Record<string, unknown>;
  enrollment: { user: { id: string; fullName: string; email: string } };
  grade?: {
    score: number;
    maxScore: number;
    passed: boolean;
    feedback?: string | null;
    gradedByAi: boolean;
  } | null;
}

export interface EngagementSummary {
  healthyCount: number;
  warningCount: number;
  atRiskCount: number;
  criticalCount: number;
  emailsSent24h: number;
  emailsFailed24h: number;
}

export interface AtRiskEnrollmentItem {
  id: string;
  userId: string;
  courseId: string;
  status: string;
  progressPct: number;
  lastActivityAt: string;
  lastNudgedAt?: string | null;
  engagementTier: number;
  engagementRisk: 'HEALTHY' | 'WARNING' | 'AT_RISK' | 'CRITICAL';
  user: { id: string; fullName: string; email: string };
  course: { id: string; title: string };
}

export interface SystemTelemetry {
  postgres: {
    healthy: boolean;
    databaseSizeBytes: number;
    activeConnections: number;
    maxConnections: number;
    pgvectorHnswReady: boolean;
  };
  redis: { healthy: boolean; usedMemoryHuman: string };
  s3: { healthy: boolean };
  lastBackupAt?: string | null;
}

export interface SystemBackupItem {
  id: string;
  s3Key: string;
  sizeBytes: number;
  checksumSha256?: string | null;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  trigger: 'SCHEDULED' | 'MANUAL';
  errorMessage?: string | null;
  startedAt: string;
  completedAt?: string | null;
}

export interface WebhookEndpointItem {
  id: string;
  url: string;
  description?: string | null;
  signingSecret: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  rawKey?: string;
}

export interface UserSessionItem {
  id: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
}

export interface StorageDocumentItem {
  id: string;
  objectKey: string;
  displayName?: string | null;
  folderPath: string;
  mimeType: string;
  sizeBytes: number;
  scanStatus: string;
  createdAt: string;
  owner?: { id: string; fullName: string; email: string };
}

export interface DocumentIngestionItem {
  id: string;
  storageObjectId: string;
  fileName: string;
  mimeType: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  extractedEmails: string[];
  extractedCount: number;
  previewText?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface EmailCampaignItem {
  id: string;
  title: string;
  subject: string;
  bodyHtml: string;
  bodyText: string;
  audienceType: 'ALL_STUDENTS' | 'AT_RISK_LEARNERS' | 'COURSE_ENROLLED' | 'INGESTED_DOCUMENT';
  status: 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'SENT' | 'FAILED';
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  sentAt?: string | null;
  createdAt: string;
}

export interface FormFieldDef {
  id: string;
  label: string;
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'date' | 'checkbox';
  required?: boolean;
  options?: string[];
  placeholder?: string;
}

export interface RegistrationFormItem {
  id: string;
  title: string;
  slug: string;
  type: 'EVENT' | 'ONBOARDING' | 'SURVEY';
  description?: string | null;
  fieldsJson: FormFieldDef[];
  isPublished: boolean;
  eventDate?: string | null;
  capacity?: number | null;
  createdAt: string;
  _count?: { submissions: number };
}

export interface FormSubmissionItem {
  id: string;
  formId: string;
  submitterName: string;
  submitterEmail: string;
  answersJson: Record<string, unknown>;
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
}

export interface CourseSuggestResult {
  courses: Array<{
    id: string;
    title: string;
    slug: string;
    category: string;
    status: 'DRAFT' | 'COMING_SOON' | 'PUBLISHED' | 'ARCHIVED';
    priceCents: number;
    currency: string;
  }>;
  categories: string[];
  lessons: Array<{
    id: string;
    title: string;
    courseId: string;
    courseTitle: string;
  }>;
}

export interface EmailDeliveryLogItem {
  id: string;
  toEmail: string;
  subject: string;
  category: string;
  status: 'QUEUED' | 'SENT' | 'FAILED';
  errorMessage?: string | null;
  sentAt?: string | null;
  createdAt: string;
}

export const backendApi = {
  auth: {
    async login(email: string, password: string) {
      const tokens = await apiRequest<{ accessToken: string; refreshToken: string }>(
        '/auth/login',
        {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ email, password }),
        },
      );
      tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
      return backendApi.auth.me();
    },
    async register(input: {
      fullName: string;
      email: string;
      password: string;
      role: 'INSTRUCTOR' | 'ORG_ADMIN';
    }) {
      const tokens = await apiRequest<{ accessToken: string; refreshToken: string }>(
        '/auth/register',
        {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify(input),
        },
      );
      tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
      return backendApi.auth.me();
    },
    me() {
      return apiRequest<BackendUserProfile>('/auth/me');
    },
    updateMe(fullName: string) {
      return apiRequest<BackendUserProfile>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName }),
      });
    },
    changePassword(currentPassword: string, newPassword: string) {
      return apiRequest<{ changed: boolean }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    },
    async logout() {
      try {
        const refreshToken = tokenStore.getRefreshToken();
        await apiRequest('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
      } finally {
        tokenStore.clear();
      }
    },
    listSessions() {
      return apiRequest<UserSessionItem[]>('/auth/sessions');
    },
    revokeSession(sessionId: string) {
      return apiRequest<{ revoked: boolean }>(`/auth/sessions/${sessionId}`, {
        method: 'DELETE',
      });
    },
    revokeAllSessions() {
      return apiRequest<{ revokedCount: number }>('/auth/sessions/revoke-all', {
        method: 'POST',
      });
    },
  },

  admin: {
    getDashboard() {
      return apiRequest<AdminDashboardSummary>('/admin/dashboard');
    },
    listOrgCourses(params?: PageParams) {
      return apiRequest<PaginatedResult<BackendCourse>>(`/admin/courses${toQueryString(params)}`, {
        signal: params?.signal,
      });
    },
    suggestCourses(q?: string) {
      const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      return apiRequest<CourseSuggestResult>(`/admin/courses/suggest${qs}`);
    },
    listStudents(params?: PageParams) {
      return apiRequest<PaginatedResult<StudentSummaryItem>>(
        `/admin/students${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    listCertificates(params?: PageParams) {
      return apiRequest<PaginatedResult<CertificateRecordItem>>(
        `/admin/certificates${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    getEngagementSummary() {
      return apiRequest<EngagementSummary>('/admin/engagement/summary');
    },
    runEngagementScan() {
      return apiRequest<{ nudged: number }>('/admin/engagement/scan', { method: 'POST' });
    },
    listAtRisk(params?: PageParams & { risk?: AtRiskEnrollmentItem['engagementRisk'] }) {
      const qs = toQueryString(params);
      const sep = qs ? '&' : '?';
      const riskParam = params?.risk ? `${sep}risk=${encodeURIComponent(params.risk)}` : '';
      return apiRequest<PaginatedResult<AtRiskEnrollmentItem>>(
        `/admin/engagement/at-risk${qs}${riskParam}`,
        { signal: params?.signal },
      );
    },
    nudgeLearner(enrollmentId: string) {
      return apiRequest<{ queued: boolean; logId?: string }>(
        `/admin/engagement/${enrollmentId}/nudge`,
        { method: 'POST' },
      );
    },
    listMailLogs(params?: PageParams & { status?: EmailDeliveryLogItem['status'] }) {
      const qs = toQueryString(params);
      const sep = qs ? '&' : '?';
      const statusParam = params?.status ? `${sep}status=${encodeURIComponent(params.status)}` : '';
      return apiRequest<PaginatedResult<EmailDeliveryLogItem>>(
        `/admin/mail-logs${qs}${statusParam}`,
        { signal: params?.signal },
      );
    },
    getMailHealth() {
      return apiRequest<{ ok: boolean; host: string; port: number; error?: string }>(
        '/admin/mail-logs/health',
      );
    },
    retryMailLog(logId: string) {
      return apiRequest<{ queued: boolean; logId?: string }>(`/admin/mail-logs/${logId}/retry`, {
        method: 'POST',
      });
    },
    listPendingVerifications() {
      return apiRequest<PendingVerificationItem[]>('/admin/verifications/pending');
    },
    requestApproveKyc(verificationId: string, reason?: string) {
      return apiRequest<ApprovalRequestItem>(
        `/admin/verifications/${verificationId}/request-approve`,
        { method: 'POST', body: JSON.stringify({ reason }) },
      );
    },
    requestPublishCourse(courseId: string, reason?: string) {
      return apiRequest<ApprovalRequestItem>(`/admin/courses/${courseId}/request-publish`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },
    requestArchiveCourse(courseId: string, reason?: string) {
      return apiRequest<ApprovalRequestItem>(`/admin/courses/${courseId}/request-archive`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },
    requestDeleteCourse(courseId: string, reason?: string) {
      return apiRequest<ApprovalRequestItem>(`/admin/courses/${courseId}/request-delete`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },
    requestSuspendUser(userId: string, reason?: string) {
      return apiRequest<ApprovalRequestItem>(`/admin/users/${userId}/request-suspend`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },
  },

  superAdmin: {
    listPendingApprovals() {
      return apiRequest<ApprovalRequestItem[]>('/super-admin/approvals/pending');
    },
    decideApproval(
      approvalId: string,
      decision: 'APPROVE' | 'REJECT',
      decisionNote?: string,
    ) {
      return apiRequest<ApprovalRequestItem>(`/super-admin/approvals/${approvalId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision, decisionNote }),
      });
    },
    listAuditLogs(params?: PageParams) {
      return apiRequest<PaginatedResult<BackendAuditLog>>(
        `/super-admin/audit-logs${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    listUsers(params?: PageParams) {
      return apiRequest<
        PaginatedResult<{
          id: string;
          email: string;
          fullName: string;
          role: BackendRole;
          verificationStatus: string;
          isActive: boolean;
          createdAt: string;
        }>
      >(`/super-admin/users${toQueryString(params)}`, { signal: params?.signal });
    },
    updateUserRole(userId: string, role: BackendRole) {
      return apiRequest<{ id: string; role: BackendRole }>(`/super-admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
    },
  },

  courses: {
    listPublished(params?: PageParams) {
      return apiRequest<PaginatedResult<BackendCourse>>(`/courses${toQueryString(params)}`, {
        signal: params?.signal,
      });
    },
    search(q: string) {
      return apiRequest<BackendCourse[]>(`/courses/search?q=${encodeURIComponent(q)}`);
    },
    getById(courseId: string) {
      return apiRequest<BackendCourse>(`/courses/${courseId}`);
    },
    create(dto: {
      title: string;
      slug: string;
      description: string;
      passingScore?: number;
      priceCents?: number;
      currency?: string;
      category?: string;
    }) {
      return apiRequest<BackendCourse>('/courses', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    update(
      courseId: string,
      dto: Partial<{
        title: string;
        slug: string;
        description: string;
        passingScore: number;
        priceCents: number;
        currency: string;
        category: string;
        thumbnailUrl: string;
      }>,
    ) {
      return apiRequest<BackendCourse>(`/courses/${courseId}`, {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    updateStatus(courseId: string, status: 'DRAFT' | 'COMING_SOON' | 'PUBLISHED' | 'ARCHIVED') {
      return apiRequest<BackendCourse>(`/courses/${courseId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
    reorderModules(courseId: string, moduleIds: string[]) {
      return apiRequest<{ ok: boolean }>(`/courses/${courseId}/modules/reorder`, {
        method: 'PATCH',
        body: JSON.stringify({ moduleIds }),
      });
    },
    reorderLessons(moduleId: string, lessonIds: string[]) {
      return apiRequest<{ ok: boolean }>(`/courses/modules/${moduleId}/lessons/reorder`, {
        method: 'PATCH',
        body: JSON.stringify({ lessonIds }),
      });
    },
    addModule(courseId: string, dto: { title: string; sortOrder: number; unlockAfter?: number }) {
      return apiRequest(`/courses/${courseId}/modules`, {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    updateModule(moduleId: string, dto: Partial<{ title: string; sortOrder: number; unlockAfter: number }>) {
      return apiRequest(`/courses/modules/${moduleId}`, {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    deleteModule(moduleId: string) {
      return apiRequest<{ deleted: boolean }>(`/courses/modules/${moduleId}`, {
        method: 'DELETE',
      });
    },
    addLesson(
      moduleId: string,
      dto: { title: string; sortOrder: number; durationSeconds?: number; isPreview?: boolean },
    ) {
      return apiRequest(`/courses/modules/${moduleId}/lessons`, {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    updateLesson(
      lessonId: string,
      dto: Partial<{ title: string; sortOrder: number; durationSeconds: number; isPreview: boolean }>,
    ) {
      return apiRequest(`/courses/lessons/${lessonId}`, {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    deleteLesson(lessonId: string) {
      return apiRequest<{ deleted: boolean }>(`/courses/lessons/${lessonId}`, {
        method: 'DELETE',
      });
    },
    presignMedia(lessonId: string, filename: string, contentType: string) {
      return apiRequest<{
        s3RawKey: string;
        bucket: string;
        uploadUrl: string;
        expiresInSeconds: number;
      }>(`/courses/lessons/${lessonId}/media/presign`, {
        method: 'POST',
        body: JSON.stringify({ filename, contentType }),
      });
    },
    registerMedia(lessonId: string, s3RawKey: string) {
      return apiRequest(`/courses/lessons/${lessonId}/media`, {
        method: 'POST',
        body: JSON.stringify({ s3RawKey }),
      });
    },
  },

  analytics: {
    getCourseAnalytics(courseId: string) {
      return apiRequest<CourseAnalyticsSummary>(`/analytics/courses/${courseId}`);
    },
  },

  automation: {
    listRules(courseId: string) {
      return apiRequest<AutomationRuleItem[]>(`/automation/courses/${courseId}/rules`);
    },
    createRule(
      courseId: string,
      dto: { trigger: string; actionType: string; configJson: Record<string, unknown> },
    ) {
      return apiRequest<AutomationRuleItem>(`/automation/courses/${courseId}/rules`, {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    toggleRule(ruleId: string, isActive: boolean) {
      return apiRequest<AutomationRuleItem>(`/automation/rules/${ruleId}/toggle`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      });
    },
    listDlq() {
      return apiRequest<DlqJobItem[]>('/automation/dlq');
    },
    retryDlq(jobId: string) {
      return apiRequest<{ retried: boolean; jobId?: string; reason?: string }>(
        `/automation/dlq/${encodeURIComponent(jobId)}/retry`,
        { method: 'POST' },
      );
    },
  },

  assessments: {
    listForCourse(courseId: string) {
      return apiRequest<AssessmentItem[]>(`/assessments/courses/${courseId}`);
    },
    create(
      lessonId: string,
      dto: {
        title: string;
        type: 'QUIZ' | 'ASSIGNMENT' | 'CODE_CHALLENGE';
        passingScore?: number;
        rubricJson?: Record<string, unknown>;
        questions: Array<{
          prompt: string;
          optionsJson?: string[];
          correctAnswer?: string;
          points?: number;
        }>;
      },
    ) {
      return apiRequest<AssessmentItem>(`/assessments/lessons/${lessonId}`, {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    aiGenerate(lessonId: string) {
      return apiRequest<AssessmentItem>(`/assessments/lessons/${lessonId}/ai-generate`, {
        method: 'POST',
      });
    },
    listSubmissions(assessmentId: string) {
      return apiRequest<SubmissionItem[]>(`/assessments/${assessmentId}/submissions`);
    },
  },

  certificates: {
    verify(hash: string) {
      return apiRequest<{
        valid: boolean;
        verificationHash: string;
        issuedAt: string;
        learner: string;
        course: string;
      }>(`/certificates/verify/${encodeURIComponent(hash)}`, { skipAuth: true });
    },
  },

  commerce: {
    listOrders(params?: PageParams) {
      return apiRequest<{
        totalRevenueCents: number;
        paidOrdersCount: number;
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        orders: Array<{
          id: string;
          amountCents: number;
          currency: string;
          status: string;
          createdAt: string;
          user: { fullName: string; email: string };
          course: { title: string };
          coupon?: { code: string; discountPct: number } | null;
        }>;
        coupons: Array<{
          id: string;
          code: string;
          discountPct: number;
          maxUses: number;
          usedCount: number;
          isActive: boolean;
        }>;
      }>(`/commerce/orders${toQueryString(params)}`, { signal: params?.signal });
    },
    createCoupon(dto: { code: string; discountPct: number; maxUses?: number }) {
      return apiRequest('/commerce/coupons', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
  },

  platformOps: {
    heartbeat(courseId?: string) {
      return apiRequest<{ ok: boolean }>('/platform/presence/heartbeat', {
        method: 'POST',
        body: JSON.stringify({ courseId }),
      });
    },
    getTelemetry() {
      return apiRequest<SystemTelemetry>('/platform/telemetry');
    },
    getPresence() {
      return apiRequest<{ onlineCount: number; activeSessions: number }>('/platform/presence');
    },
    listBackups(params?: PageParams) {
      return apiRequest<PaginatedResult<SystemBackupItem>>(
        `/platform/backups${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    triggerBackup() {
      return apiRequest<SystemBackupItem>('/platform/backups', { method: 'POST' });
    },
    getBackupDownload(backupId: string) {
      return apiRequest<{ url: string; expiresInSeconds: number }>(
        `/platform/backups/${backupId}/download`,
      );
    },
    listWebhooks() {
      return apiRequest<WebhookEndpointItem[]>('/platform/webhooks');
    },
    createWebhook(dto: { url: string; description?: string; events: string[] }) {
      return apiRequest<WebhookEndpointItem>('/platform/webhooks', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    deleteWebhook(endpointId: string) {
      return apiRequest<{ deleted: boolean }>(`/platform/webhooks/${endpointId}`, {
        method: 'DELETE',
      });
    },
    listApiKeys() {
      return apiRequest<ApiKeyItem[]>('/platform/api-keys');
    },
    createApiKey(dto: { name: string; scopes: string[]; expiresInDays?: number }) {
      return apiRequest<ApiKeyItem>('/platform/api-keys', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    revokeApiKey(keyId: string) {
      return apiRequest<{ id: string; revokedAt: string }>(`/platform/api-keys/${keyId}`, {
        method: 'DELETE',
      });
    },
  },

  storageVault: {
    list(params?: PageParams & { folder?: string }) {
      const qs = toQueryString(params);
      const sep = qs ? '&' : '?';
      const folderParam = params?.folder ? `${sep}folder=${encodeURIComponent(params.folder)}` : '';
      return apiRequest<PaginatedResult<StorageDocumentItem> & { totalBytesUsed: number }>(
        `/admin/storage${qs}${folderParam}`,
        { signal: params?.signal },
      );
    },
    presign(dto: { filename: string; mimeType: string; sizeBytes: number; folderPath?: string }) {
      return apiRequest<{
        storageObjectId: string;
        objectKey: string;
        uploadUrl: string;
        expiresInSeconds: number;
      }>('/admin/storage/presign', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    confirm(id: string, sizeBytes?: number) {
      return apiRequest<StorageDocumentItem>(`/admin/storage/${id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ sizeBytes }),
      });
    },
    getDownloadUrl(id: string) {
      return apiRequest<{ url: string; expiresInSeconds: number }>(`/admin/storage/${id}/download`);
    },
    remove(id: string) {
      return apiRequest<{ deleted: boolean }>(`/admin/storage/${id}`, { method: 'DELETE' });
    },
  },

  marketing: {
    ingestDocument(storageObjectId: string) {
      return apiRequest<DocumentIngestionItem>(`/admin/marketing/ingest/${storageObjectId}`, {
        method: 'POST',
      });
    },
    listIngestions(params?: PageParams) {
      return apiRequest<PaginatedResult<DocumentIngestionItem>>(
        `/admin/marketing/ingestions${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    listCampaigns(params?: PageParams) {
      return apiRequest<PaginatedResult<EmailCampaignItem>>(
        `/admin/marketing/campaigns${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    createCampaign(dto: {
      title: string;
      subject: string;
      bodyHtml: string;
      audienceType: EmailCampaignItem['audienceType'];
      audienceConfigJson?: Record<string, unknown>;
    }) {
      return apiRequest<EmailCampaignItem>('/admin/marketing/campaigns', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    sendCampaign(id: string) {
      return apiRequest<EmailCampaignItem>(`/admin/marketing/campaigns/${id}/send`, {
        method: 'POST',
      });
    },
  },

  forms: {
    list(params?: PageParams) {
      return apiRequest<PaginatedResult<RegistrationFormItem>>(
        `/admin/forms${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    create(dto: {
      title: string;
      type?: RegistrationFormItem['type'];
      description?: string;
      fields: FormFieldDef[];
      isPublished?: boolean;
      eventDate?: string;
      capacity?: number;
    }) {
      return apiRequest<RegistrationFormItem>('/admin/forms', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    togglePublish(formId: string, isPublished: boolean) {
      return apiRequest<RegistrationFormItem>(`/admin/forms/${formId}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished }),
      });
    },
    remove(formId: string) {
      return apiRequest<{ deleted: boolean }>(`/admin/forms/${formId}`, { method: 'DELETE' });
    },
    listSubmissions(formId: string, params?: PageParams) {
      return apiRequest<PaginatedResult<FormSubmissionItem>>(
        `/admin/forms/${formId}/submissions${toQueryString(params)}`,
        { signal: params?.signal },
      );
    },
    decideSubmission(submissionId: string, status: FormSubmissionItem['status']) {
      return apiRequest<FormSubmissionItem>(`/admin/forms/submissions/${submissionId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
    getPublic(slug: string) {
      return apiRequest<RegistrationFormItem & { organization?: { name: string } }>(
        `/forms/public/${encodeURIComponent(slug)}`,
        { skipAuth: true },
      );
    },
    submitPublic(
      slug: string,
      dto: { submitterName: string; submitterEmail: string; answers: Record<string, unknown> },
    ) {
      return apiRequest<FormSubmissionItem>(`/forms/public/${encodeURIComponent(slug)}/submit`, {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(dto),
      });
    },
  },
  webStudio: {
    getConfig<T = Record<string, unknown>>() {
      return apiRequest<T>('/admin/web-studio');
    },
    updateConfig<T = Record<string, unknown>>(dto: Partial<T>) {
      return apiRequest<T>('/admin/web-studio', {
        method: 'PATCH',
        body: JSON.stringify(dto),
      });
    },
    listSubscribers<T>(params?: PageParams & { q?: string }) {
      return apiRequest<PaginatedResult<T>>(`/admin/leads/subscribers${toQueryString(params)}`, {
        signal: params?.signal,
      });
    },
    listWaitlist<T>(params?: PageParams & { q?: string }) {
      return apiRequest<PaginatedResult<T>>(`/admin/leads/waitlist${toQueryString(params)}`, {
        signal: params?.signal,
      });
    },
    listSupportSessions<T>(params?: PageParams & { status?: string }) {
      return apiRequest<PaginatedResult<T>>(`/admin/support/sessions${toQueryString(params)}`, {
        signal: params?.signal,
      });
    },
    listSupportMessages<T>(sessionId: string) {
      return apiRequest<T[]>(`/admin/support/sessions/${encodeURIComponent(sessionId)}/messages`);
    },
    replySupportSession<T>(sessionId: string, text: string) {
      return apiRequest<T>(`/admin/support/sessions/${encodeURIComponent(sessionId)}/reply`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
    },
    updateSupportStatus<T>(sessionId: string, status: 'QUEUED' | 'ACTIVE' | 'RESOLVED') {
      return apiRequest<T>(`/admin/support/sessions/${encodeURIComponent(sessionId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
    listFeedback<T>(params?: PageParams & { status?: string }) {
      return apiRequest<PaginatedResult<T>>(`/admin/feedback${toQueryString(params)}`, {
        signal: params?.signal,
      });
    },
    updateFeedbackStatus<T>(
      id: string,
      status: 'PENDING' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED',
    ) {
      return apiRequest<T>(`/admin/feedback/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
  },
};
