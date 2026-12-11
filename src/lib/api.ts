import type { ApiResult, CourseStatus, LiveClass, Settings, User } from '@/store/types';
import type { Course } from '@/data/courses';

export type LoginStepResult =
  | { ok: true; requiresOtp: true; email: string }
  | { ok: true; requiresOtp?: false; data: User }
  | { ok: false; error: string };

/**
 * Backend API contract for the standalone MERP Academy Admin Portal.
 * Replace these methods with HTTP/SDK calls when connecting to the shared backend.
 */
export interface AdminApi {
  // Auth & 2-Step OTP
  login(email: string, password: string): LoginStepResult;
  verifyAdminOtp(code: string): ApiResult<User>;
  resendAdminOtp(): void;
  cancelOtp(): void;
  logout(): void;
  requestReset(email: string): void;
  resetPassword(newPassword: string): ApiResult;

  // Admin Profile & Security
  updateProfile(patch: Partial<Pick<User, 'name' | 'phone' | 'bio'>>): void;
  changePassword(current: string, next: string): ApiResult;

  // Courses & curriculum
  saveCourse(course: Course): void;
  setCourseStatus(courseId: string, status: CourseStatus): void;
  activityHasRecords(activityId: string): boolean;

  // Students & follow-up
  setUserActive(userId: string, active: boolean): void;
  sendLearnerFollowUp(input: {
    userId?: string;
    courseId: string;
    subject: string;
    message: string;
    channel: 'email_and_lms' | 'lms_only';
  }): void;

  // Assignments & review queue
  markUnderReview(submissionId: string): void;
  reviewSubmission(submissionId: string, decision: 'approved' | 'revision', score: number, feedback: string): void;

  // Live classes
  saveLiveClass(lc: LiveClass): void;
  cancelLiveClass(id: string): void;
  setLiveRecording(id: string, recordingUrl: string): void;

  // Payments & certificates
  refundPayment(ref: string, reason: string, removeAccess: boolean): ApiResult;
  revokeCertificate(id: string): void;
  reinstateCertificate(id: string): void;
  issueCertificate(userId: string, courseId: string): void;

  // Settings & notifications
  updateSettings(patch: Partial<Settings>): void;
  markRead(id: string): void;
  markAllRead(to: string): void;
  resetDemo(): void;
}
