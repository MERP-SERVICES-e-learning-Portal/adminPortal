import { apiRequest, tokenStore } from '@/lib/http';

export type BackendRole = 'STUDENT' | 'INSTRUCTOR' | 'ORG_ADMIN' | 'SUPER_ADMIN';

export interface BackendUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: BackendRole;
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
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  passingScore: number;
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

export interface DlqJobItem {
  id: string;
  name: string;
  data: Record<string, unknown>;
  timestamp: number;
}

export const backendApi = {
  auth: {
    async login(organizationSlug: string, email: string, password: string) {
      const tokens = await apiRequest<{ accessToken: string; refreshToken: string }>(
        '/auth/login',
        {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ organizationSlug, email, password }),
        },
      );
      tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
      return backendApi.auth.me();
    },
    me() {
      return apiRequest<BackendUserProfile>('/auth/me');
    },
    async logout() {
      try {
        await apiRequest('/auth/logout', { method: 'POST' });
      } finally {
        tokenStore.clear();
      }
    },
  },

  admin: {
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
    listAuditLogs() {
      return apiRequest<BackendAuditLog[]>('/super-admin/audit-logs');
    },
  },

  courses: {
    listPublished() {
      return apiRequest<BackendCourse[]>('/courses');
    },
    search(q: string) {
      return apiRequest<BackendCourse[]>(`/courses/search?q=${encodeURIComponent(q)}`);
    },
    getById(courseId: string) {
      return apiRequest<BackendCourse>(`/courses/${courseId}`);
    },
    create(dto: { title: string; slug: string; description: string; passingScore?: number }) {
      return apiRequest<BackendCourse>('/courses', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
    },
    addModule(courseId: string, dto: { title: string; sortOrder: number; unlockAfter?: number }) {
      return apiRequest(`/courses/${courseId}/modules`, {
        method: 'POST',
        body: JSON.stringify(dto),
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
  },
};
