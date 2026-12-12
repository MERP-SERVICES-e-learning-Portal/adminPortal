import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { safeStorage, uid } from '@/lib/utils';
import { createAuditRecord } from '@/lib/tracker';
import { sendTransactionalEmail } from '@/lib/email';
import { lmsConnector } from '@/lib/lmsConnector';
import {
  createOnboardingToken, isValidEmail, isValidPhone, maskEmail,
  sanitizeEmail, sanitizeMultilineText, sanitizeText,
} from '@/lib/security';
import { COURSES, DEFAULT_COURSES, getCourseById, type Course } from '@/data/courses';
import { flatActivities, findActivity, getLessons, lessonKey, MAIN_LESSON, type ActivityRef } from '@/data/content';
import { CERTIFICATES, COURSE_CODE, type CertificateRecord } from '@/data/certificates';
import type { AssignmentStatus, CourseStatus } from '@/lib/status';
import type { LoginStepResult } from '@/lib/api';
import type {
  AdminLevel, AppNotification, AuditAction, AuditEntry, CompanyPartner, CompanyStatus,
  EmailAudience, EmailCampaign, EmailCampaignCategory, LiveClass,
  OnboardingInvite, OnboardingKind, Payment, Review, Settings, StoreState, Submission, User,
} from '@/store/types';

export * from '@/store/types';

export const DEFAULT_SETTINGS: Settings = {
  progression: 'sequential',
  latePolicy: 'allow',
  deadlineDays: 6,
  requireAllLessons: true,
  minScore: 0,
  certTitle: 'Certificate of completion',
  issuer: 'MERP Academy',
  signatory: '',
  signatoryRole: 'Lead instructor · MERP Academy',
  platformName: 'MERP Academy',
  supportEmail: 'support@merp.academy',
  emailNotifications: true,
  emailSenderName: 'MERP Academy',
  emailReplyTo: 'support@merp.academy',
  requireAdminOtp: true,
};

type State = StoreState;
const k = (userId: string, activityId: string) => `${userId}:${activityId}`;
const DAY = 86400000;
const iso = (offsetDays: number, hour?: number) => {
  const d = new Date(Date.now() + offsetDays * DAY);
  if (hour !== undefined) d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const now = () => new Date().toISOString();

/* ------------------------------------------------------------------ */
function buildSeed(): State {
  const courses: Course[] = JSON.parse(JSON.stringify(DEFAULT_COURSES));
  syncCourses(courses);
  const amaka = 'u-amaka';
  const ux = flatActivities(getCourseById('c-uiux')!);
  const career = flatActivities(getCourseById('c-career')!);
  const data = flatActivities(getCourseById('c-data')!);

  const lessons: State['lessons'] = {};
  const tasks: State['tasks'] = {};
  const submissions: Submission[] = [];
  const done = (r: ActivityRef, daysAgo: number) => {
    lessons[k(amaka, r.activity.id)] = { pos: r.activity.lessonMins * 60, max: r.activity.lessonMins * 60, dur: r.activity.lessonMins * 60, status: 'completed', updatedAt: iso(-daysAgo) };
  };
  const approve = (r: ActivityRef, daysAgo: number, score: number, feedback: string) => {
    done(r, daysAgo + 1);
    tasks[k(amaka, r.activity.id)] = { status: 'approved', startedAt: iso(-daysAgo - 2), updatedAt: iso(-daysAgo) };
    submissions.push({
      id: uid('s'), userId: amaka, courseId: r.course.id, activityId: r.activity.id, attempt: 1,
      text: 'Submission notes attached.', links: [], files: [{ name: `${r.activity.title}.pdf`, size: 1_240_000, type: 'application/pdf' }],
      submittedAt: iso(-daysAgo - 1), late: false,
      review: { score, maxScore: 20, feedback, decision: 'approved', reviewedAt: iso(-daysAgo), reviewer: 'Ifeoma Nwosu' },
    });
  };

  career.forEach((r, i) => (r.activity.kind === 'task' ? approve(r, 90 - i * 5, 18, 'Strong, clear work. Approved.') : done(r, 95)));
  done(ux[0], 18);
  approve(ux[1], 14, 17, 'Great annotations — your observations on spacing were spot on. Push your improvement ideas further next time.');
  approve(ux[2], 9, 19, 'Three genuinely different directions. Your rationale for the chosen layout was convincing.');
  done(ux[3], 6);
  tasks[k(amaka, ux[3].activity.id)] = { status: 'revision_required', startedAt: iso(-6), updatedAt: iso(-1) };
  submissions.push({
    id: uid('s'), userId: amaka, courseId: 'c-uiux', activityId: ux[3].activity.id, attempt: 1,
    text: 'I interviewed my sister and a colleague about how they save. Both use bank apps but find them confusing.',
    links: [], files: [{ name: 'interview-notes.pdf', size: 820_000, type: 'application/pdf' }],
    submittedAt: iso(-3), late: false,
    review: {
      score: 11, maxScore: 20, decision: 'revision', reviewedAt: iso(-1), reviewer: 'Ifeoma Nwosu',
      feedback: 'Good start. Two things to fix before I can approve: (1) attach your interview guide — I need to see the questions you asked; (2) your insights read as opinions. Back each of your three insights with a direct quote from the interviews.',
    },
  });
  lessons[k(amaka, ux[4].activity.id)] = { pos: 18 * 60, max: 18 * 60, dur: ux[4].activity.lessonMins * 60, status: 'in_progress', updatedAt: iso(-2) };
  void data;

  const notifications: AppNotification[] = [
    { id: uid('n'), to: 'admin', kind: 'submission', title: 'New submission', body: 'Amaka Obi · Interview two potential users (attempt 1)', link: '/assignments', createdAt: iso(-3), read: true },
    { id: uid('n'), to: 'admin', kind: 'purchase', title: 'New purchase', body: 'Amaka Obi bought Data Analysis with Excel & SQL', link: '/payments', createdAt: iso(-2), read: false },
  ];

  const liveClasses: LiveClass[] = [
    { id: 'lc1', courseId: 'c-uiux', activityId: ux[2].activity.id, title: 'Design critique: layout sketches', description: 'Bring your three sketches — we’ll critique a few live.', startsAt: iso(-10, 16), mins: 60, link: 'https://meet.google.com/abc-defg-hij', host: 'Ifeoma Nwosu', status: 'scheduled', recording: true, recordingUrl: 'https://vimeo.com/merp/critique-layouts' },
    { id: 'lc2', courseId: 'c-uiux', activityId: ux[4].activity.id, title: 'Wireframing workshop', description: 'Live walkthrough of wireframing a landing page in Figma, plus Q&A.', startsAt: iso(2, 16), mins: 75, link: 'https://meet.google.com/xyz-wire-frm', host: 'Ifeoma Nwosu', status: 'scheduled' },
    { id: 'lc3', courseId: 'c-uiux', title: 'Office hours', description: 'Drop-in help for any task.', startsAt: iso(5, 18), mins: 45, link: 'https://meet.google.com/off-hour-uxd', host: 'Ifeoma Nwosu', status: 'cancelled' },
    { id: 'lc4', courseId: 'c-uiux', activityId: ux[7].activity.id, title: 'Components clinic', description: 'Building variants and auto-layout properly.', startsAt: iso(9, 16), mins: 60, link: 'https://meet.google.com/cmp-clinic-01', host: 'Ifeoma Nwosu', status: 'scheduled' },
    { id: 'lc5', courseId: 'c-data', activityId: data[2].activity.id, title: 'SQL live lab', description: 'Write queries together against the sales dataset.', startsAt: iso(6, 17), mins: 90, link: 'https://zoom.us/j/9876543210', host: 'Aisha Bello', status: 'scheduled' },
    { id: 'lc6', courseId: 'c-career', activityId: career[2].activity.id, title: 'Mock interview practice', description: 'Live STAR practice in pairs.', startsAt: iso(-80, 18), mins: 60, link: 'https://meet.google.com/car-eer-mck', host: 'Bola Ade', status: 'scheduled', recording: true, recordingUrl: 'https://vimeo.com/merp/mock-interviews' },
    { id: 'lc7', courseId: 'c-uiux', title: 'Kick-off & Q&A', description: 'Meet the cohort and ask anything about the course.', startsAt: iso(-16, 17), mins: 45, link: 'https://meet.google.com/kik-off-uxd', host: 'Ifeoma Nwosu', status: 'scheduled' },
  ];

  return addCohort({
    courses,
    users: [
      { id: amaka, name: 'Amaka Obi', email: 'amaka@merp.academy', password: 'merp1234', role: 'student', verified: true, active: true, createdAt: iso(-120), phone: '+234 803 000 0000', bio: 'Aspiring product designer based in Lagos.' },
      { id: 'u-admin', name: 'Tunde Adeyemi', email: 'admin@merp.academy', password: 'admin1234', role: 'admin', adminLevel: 'admin', department: 'Academy Operations', verified: true, active: true, createdAt: iso(-700), phone: '+234 809 123 4567', bio: 'Academy Operations Lead · MERP Academy' },
      { id: 'u-superadmin', name: 'Chidi Nwankwo', email: 'superadmin@merp.academy', password: 'super1234', role: 'admin', adminLevel: 'super_admin', department: 'Executive Governance', verified: true, active: true, createdAt: iso(-800), phone: '+234 801 888 0001', bio: 'Super Administrator · Platform Governance & Oversight' },
    ],
    sessionUserId: null,
    pendingOtpEmail: null,
    pendingEmail: null,
    resetEmail: null,
    payments: [
      { ref: 'PSK_8F2K1A9Q', userId: amaka, courseId: 'c-uiux', amount: 85000, provider: 'Paystack', status: 'success', createdAt: iso(-20) },
      { ref: 'PSK_3M7Z0B2C', userId: amaka, courseId: 'c-career', amount: 35000, provider: 'Paystack', status: 'success', createdAt: iso(-110) },
      { ref: 'FLW_Q4D8N1XT', userId: amaka, courseId: 'c-data', amount: 65000, provider: 'Flutterwave', status: 'failed', createdAt: iso(-2.1) },
      { ref: 'FLW_7HC2LW0P', userId: amaka, courseId: 'c-data', amount: 65000, provider: 'Flutterwave', status: 'success', createdAt: iso(-2) },
    ],
    enrolments: [
      { userId: amaka, courseId: 'c-uiux', enrolledAt: iso(-20), paymentRef: 'PSK_8F2K1A9Q' },
      { userId: amaka, courseId: 'c-career', enrolledAt: iso(-110), paymentRef: 'PSK_3M7Z0B2C' },
      { userId: amaka, courseId: 'c-data', enrolledAt: iso(-2), paymentRef: 'FLW_7HC2LW0P' },
    ],
    lessons,
    tasks,
    quizzes: {},
    submissions,
    notifications,
    certificates: CERTIFICATES.map((c) => (c.id === 'MERP-CR-2025-00142' ? { ...c, userId: amaka } : c)),
    liveClasses,
    companies: [
      {
        id: 'comp-paystack',
        kind: 'corporate',
        name: 'Paystack Academy Hub',
        industry: 'Fintech & Payments',
        registrationId: 'RC-1182041',
        contactName: 'Seyi Adebowale',
        contactRole: 'Head of Learning & Enablement',
        email: 'seyi@paystack-partner.example',
        phone: '+234 803 442 1180',
        seatsRequested: 25,
        courseIds: ['c-fe', 'c-sec'],
        preferredCohort: 'January 2027 Cohort',
        notes: 'Onboarding engineering & security analysts for Q1 certification.',
        status: 'active',
        consentAcceptedAt: iso(-18),
        submittedAt: iso(-20),
        referenceCode: 'MERP-ORG-4012',
      },
      {
        id: 'comp-kuda',
        kind: 'corporate',
        name: 'Kuda Operations Group',
        industry: 'Digital Banking',
        registrationId: 'RC-1509832',
        contactName: 'Chidinma Okafor',
        contactRole: 'People Operations Lead',
        email: 'chidinma@kuda-partner.example',
        phone: '+234 809 771 3340',
        seatsRequested: 15,
        courseIds: ['c-data', 'c-pm'],
        preferredCohort: 'January 2027 Cohort',
        notes: 'Product & SQL analytics upskilling for operations leads.',
        status: 'approved',
        consentAcceptedAt: iso(-6),
        submittedAt: iso(-7),
        referenceCode: 'MERP-ORG-4088',
      },
      {
        id: 'comp-monie',
        kind: 'corporate',
        name: 'Moniepoint Design Guild',
        industry: 'Financial Infrastructure',
        contactName: 'Babatunde Lawal',
        contactRole: 'Design Manager',
        email: 'tunde.lawal@monie-partner.example',
        phone: '+234 812 559 9021',
        seatsRequested: 12,
        courseIds: ['c-uiux'],
        preferredCohort: 'February 2027 Cohort',
        notes: 'Requesting team seats for UI/UX Design Foundations.',
        status: 'pending_review',
        consentAcceptedAt: iso(-1),
        submittedAt: iso(-1),
        referenceCode: 'MERP-ORG-4105',
      },
    ],
    onboardingInvites: [
      {
        id: 'inv-corp-default',
        token: createOnboardingToken('inv-corp-default', 'corporate', 30),
        kind: 'corporate',
        label: 'Q1 Corporate Partner Onboarding Link',
        createdBy: 'Tunde Adeyemi',
        createdAt: iso(-5),
        expiresAt: new Date(Date.now() + 25 * 86_400_000).toISOString(),
        usedCount: 2,
      },
    ],
    emailCampaigns: [
      {
        id: 'camp-dec-wishes',
        category: 'new_month',
        audience: 'management',
        audienceLabel: 'Management & Leadership',
        recipientCount: 8,
        subject: 'Happy New Month & Q4 Executive Appreciation — MERP Academy',
        greeting: 'Dear Management & Leadership Team,',
        body: 'Wishing everyone a productive and impactful new month. Thank you for driving record learner completions and corporate partnerships this quarter.',
        sentBy: 'Tunde Adeyemi',
        sentAt: iso(-10),
        status: 'sent',
      },
      {
        id: 'camp-nov-news',
        category: 'newsletter',
        audience: 'students',
        audienceLabel: 'All Active Students',
        recipientCount: 10,
        subject: 'MERP Academy Monthly Newsletter: New Cybersecurity & React Labs',
        greeting: 'Hello MERP Learners,',
        body: 'We just rolled out integrated sandbox workspaces across Cybersecurity Fundamentals and Frontend Development with React. Check your dashboard for this week’s live walkthroughs.',
        sentBy: 'Ifeoma Nwosu',
        sentAt: iso(-16),
        status: 'sent',
      },
    ],
    recent: {},
    settings: { ...DEFAULT_SETTINGS },
    audit: [
      { id: uid('au'), at: iso(-1), actor: 'Ifeoma Nwosu', action: 'review.revision', target: 'Amaka Obi · Interview two potential users', detail: 'Score 11/20', link: '/students/u-amaka' },
      { id: uid('au'), at: iso(-9), actor: 'Ifeoma Nwosu', action: 'review.approved', target: 'Amaka Obi · Sketch three layout ideas for a landing page', detail: 'Score 19/20', link: '/students/u-amaka' },
      { id: uid('au'), at: iso(-12), actor: 'Tunde Adeyemi', action: 'course.price', target: 'Data Analysis with Excel & SQL', detail: '₦60,000 → ₦65,000', link: '/courses/c-data' },
      { id: uid('au'), at: iso(-15), actor: 'Tunde Adeyemi', action: 'user.deactivated', target: 'David Etim', link: '/students/u-s9' },
    ],
    remindersSent: [],
    liveReminders: {},
  });
}

function addCohort(s: State): State {
  const names = ['Chinedu Okafor', 'Fatima Bello', 'Tolu Adeyemi', 'Ngozi Eze', 'Emeka Nwankwo', 'Halima Yusuf', 'Seun Bakare', 'Zainab Musa', 'David Etim'];
  const cycle = ['c-uiux', 'c-pm', 'c-fe', 'c-data', 'c-mkt', 'c-career', 'c-sec', 'c-nocode'];
  const feedback = ['Clear and well structured — approved.', 'Good work; tighten the rationale next time.', 'Solid submission that meets every requirement.', 'Nice attention to detail. Approved.'];
  names.forEach((name, i) => {
    const id = `u-s${i + 1}`;
    s.users.push({ id, name, email: `${name.toLowerCase().replace(' ', '.')}@example.com`, password: 'merp1234', role: 'student', verified: true, active: i !== 8, createdAt: iso(-(30 + i * 7)) });
    const courseIds = i % 2 === 0 ? [cycle[i % cycle.length], cycle[(i + 3) % cycle.length]] : [cycle[i % cycle.length]];
    courseIds.forEach((cid, ci) => {
      const course = getCourseById(cid)!;
      const enrolledAt = iso(-(9 + i * 3 + ci * 5));
      const provider: Payment['provider'] = i % 3 === 0 ? 'Flutterwave' : 'Paystack';
      const ref = `${provider === 'Paystack' ? 'PSK' : 'FLW'}_${(id + cid).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-8)}`;
      if (i === 4 && ci === 0) s.payments.push({ ref: `${ref}X`, userId: id, courseId: cid, amount: course.price, provider, status: 'failed', createdAt: iso(-(10 + i * 3)) });
      s.payments.push({ ref, userId: id, courseId: cid, amount: course.price, provider, status: 'success', createdAt: enrolledAt });
      s.enrolments.push({ userId: id, courseId: cid, enrolledAt, paymentRef: ref });
      const acts = flatActivities(course);
      const steps = ci === 0 ? Math.min(acts.length - 1, (i % 4) * 2 + 1) : 0;
      acts.forEach((r, idx) => {
        const key = k(id, r.activity.id);
        const dur = r.activity.lessonMins * 60;
        if (idx < steps) {
          s.lessons[key] = { pos: dur, max: dur, dur, status: 'completed', updatedAt: iso(-(steps - idx)) };
          if (r.activity.kind === 'task') {
            s.tasks[key] = { status: 'approved', startedAt: iso(-(steps - idx + 2)), updatedAt: iso(-(steps - idx)) };
            s.submissions.push({
              id: `s-${id}-${r.activity.id}`, userId: id, courseId: cid, activityId: r.activity.id, attempt: 1,
              text: 'Submission notes and links attached.', links: [], files: [{ name: `${r.activity.title}.pdf`, size: 900_000 + idx * 1000, type: 'application/pdf' }],
              submittedAt: iso(-(steps - idx + 1)), late: false,
              review: { score: 14 + ((i + idx) % 6), maxScore: 20, feedback: feedback[(i + idx) % feedback.length], decision: 'approved', reviewedAt: iso(-(steps - idx)), reviewer: course.instructor },
            });
          }
          if (r.activity.kind === 'assessment') s.quizzes[key] = { score: 3, total: 3, passed: true, at: iso(-(steps - idx)), attempts: 1 };
        } else if (idx === steps && ci === 0 && r.activity.kind === 'task' && i % 3 !== 2) {
          s.lessons[key] = { pos: dur, max: dur, dur, status: 'completed', updatedAt: iso(-1.5) };
          const late = i === 3;
          s.tasks[key] = { status: i % 3 === 1 ? 'under_review' : 'submitted', startedAt: iso(-3), updatedAt: iso(-(0.2 + i * 0.15)) };
          const sub: Submission = {
            id: `s-${id}-${r.activity.id}`, userId: id, courseId: cid, activityId: r.activity.id, attempt: 1,
            text: `Here is my work for “${r.activity.title}”. I focused on the brief’s main deliverable and explained my decisions in the attached file.`,
            links: [`https://www.figma.com/file/demo-${id}`],
            files: [{ name: `${r.activity.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`, size: 1_450_000, type: 'application/pdf' }, { name: 'screenshots.zip', size: 6_200_000, type: 'application/zip' }],
            submittedAt: iso(-(0.2 + i * 0.15)), late,
          };
          s.submissions.push(sub);
          s.notifications.push({ id: `n-${sub.id}`, to: 'admin', kind: 'submission', title: 'New submission', body: `${name} · ${r.activity.title} (attempt 1)${late ? ' · late' : ''}`, link: `/assignments/${sub.id}`, createdAt: sub.submittedAt, read: i > 3 });
        }
      });
    });
  });
  return s;
}

const KEY = 'merp-admin-store-v4';
const load = (): State => {
  const raw = safeStorage.get(KEY);
  if (!raw) return buildSeed();
  try {
    const p = JSON.parse(raw);
    return { ...buildSeed(), ...p, settings: { ...DEFAULT_SETTINGS, ...p.settings } };
  } catch {
    return buildSeed();
  }
};

let syncedCourses: Course[] | null = null;
function syncCourses(courses: Course[]) {
  if (syncedCourses === courses) return;
  COURSES.splice(0, COURSES.length, ...courses);
  syncedCourses = courses;
}

type Result<T = void> = { ok: true; data?: T } | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/* ------------------------------------------------------------------ */
export function isActivityComplete(s: State, userId: string, ref: ActivityRef) {
  const key = k(userId, ref.activity.id);
  if (ref.activity.kind === 'task') return s.tasks[key]?.status === 'approved';
  if (ref.activity.kind === 'assessment') return !!s.quizzes[key]?.passed;
  return lessonsWatched(s, userId, ref.activity.id);
}

export function lessonsWatched(s: State, userId: string, activityId: string) {
  const ref = findActivity(activityId);
  if (!ref) return false;
  return getLessons(ref.activity).every((l) => s.lessons[k(userId, lessonKey(activityId, l.id))]?.status === 'completed');
}

export function courseProgress(s: State, userId: string, course: Course) {
  const acts = flatActivities(course);
  const completed = acts.filter((r) => isActivityComplete(s, userId, r)).length;
  const tasks = acts.filter((r) => r.activity.kind !== 'lesson');
  const approvedTasks = tasks.filter((r) => isActivityComplete(s, userId, r)).length;
  const lessonsDone = acts.filter((r) => s.lessons[k(userId, r.activity.id)]?.status === 'completed').length;
  const touched = acts.some((r) => s.lessons[k(userId, r.activity.id)] || s.tasks[k(userId, r.activity.id)]);
  const pct = acts.length ? (completed / acts.length) * 100 : 0;
  const status: CourseStatus = pct >= 100 ? 'completed' : touched ? 'in_progress' : 'not_started';
  return { pct, completed, total: acts.length, approvedTasks, totalTasks: tasks.length, outstanding: tasks.length - approvedTasks, lessonsDone, status };
}

export function meetsCompletion(s: State, userId: string, course: Course) {
  const p = courseProgress(s, userId, course);
  if (s.settings.requireAllLessons ? p.pct < 100 : p.outstanding > 0) return false;
  if (s.settings.minScore > 0) {
    const scored = s.submissions.filter((x) => x.userId === userId && x.courseId === course.id && x.review?.decision === 'approved');
    const avg = scored.length ? scored.reduce((n, x) => n + (x.review!.score / x.review!.maxScore) * 100, 0) / scored.length : 100;
    if (avg < s.settings.minScore) return false;
  }
  return true;
}

export function taskStatus(s: State, userId: string, activityId: string): AssignmentStatus {
  const q = s.quizzes[k(userId, activityId)];
  if (q) return q.passed ? 'approved' : 'in_progress';
  return s.tasks[k(userId, activityId)]?.status || 'not_started';
}

/* ------------------------------------------------------------------ */
function useStoreValue() {
  const [state, setState] = useState<State>(load);
  syncCourses(state.courses);
  useEffect(() => {
    safeStorage.set(KEY, JSON.stringify(state));
  }, [state]);

  const user = state.users.find((u) => u.id === state.sessionUserId) || null;

  const notify = (s: State, n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): State =>
    ({ ...s, notifications: [{ ...n, id: uid('n'), createdAt: now(), read: false }, ...s.notifications] });

  const audit = (s: State, e: Omit<AuditEntry, 'id' | 'at' | 'actor'>, actor?: string): State => {
    const resolvedActor = actor || s.users.find((u) => u.id === s.sessionUserId)?.name || 'Admin';
    return { ...s, audit: [createAuditRecord(e, resolvedActor), ...(s.audit || [])] };
  };

  const dispatchEmail = (to: string, templateId: Parameters<typeof sendTransactionalEmail>[0]['templateId'], vars: Record<string, string>) => {
    sendTransactionalEmail({
      to,
      templateId,
      vars,
      senderName: state.settings.emailSenderName,
      replyTo: state.settings.emailReplyTo,
      enabled: state.settings.emailNotifications,
    });
  };

  /* ---------- Auth & 2-Step OTP ---------- */
  const login = useCallback((email: string, password: string): LoginStepResult => {
    const u = state.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || u.password !== password) return fail('Email or password is incorrect.');
    if (u.role !== 'admin') return fail('This portal is restricted to administrators.');
    if (!u.active) return fail('This account has been deactivated. Contact support.');
    if (state.settings.requireAdminOtp) {
      setState((s) => ({ ...s, pendingOtpEmail: u.email }));
      dispatchEmail(u.email, 'admin.otp', { name: u.name, academy: state.settings.platformName, code: '123456' });
      return { ok: true, requiresOtp: true, email: u.email };
    }
    setState((s) => ({ ...s, sessionUserId: u.id, pendingOtpEmail: null }));
    return { ok: true, requiresOtp: false, data: u };
  }, [state.users, state.settings.requireAdminOtp, state.settings.platformName]);

  const verifyAdminOtp = useCallback((code: string): Result<User> => {
    if (!state.pendingOtpEmail) return fail('Your verification session expired. Please sign in again.');
    if (code.trim() !== '123456') return fail('Invalid verification code. Please check and try again.');
    const u = state.users.find((x) => x.email.toLowerCase() === state.pendingOtpEmail!.toLowerCase());
    if (!u) return fail('Administrator account not found.');
    setState((s) => ({ ...s, sessionUserId: u.id, pendingOtpEmail: null }));
    return { ok: true, data: u };
  }, [state.pendingOtpEmail, state.users]);

  const resendAdminOtp = useCallback(() => {
    if (!state.pendingOtpEmail) return;
    const u = state.users.find((x) => x.email.toLowerCase() === state.pendingOtpEmail!.toLowerCase());
    dispatchEmail(state.pendingOtpEmail, 'admin.otp', { name: u?.name || 'Administrator', academy: state.settings.platformName, code: '123456' });
  }, [state.pendingOtpEmail, state.users, state.settings.platformName]);

  const cancelOtp = useCallback(() => setState((s) => ({ ...s, pendingOtpEmail: null })), []);
  const logout = useCallback(() => setState((s) => ({ ...s, sessionUserId: null, pendingOtpEmail: null })), []);

  const registerAdmin = useCallback(
    (input: {
      name: string;
      email: string;
      phone?: string;
      department?: string;
      password: string;
      adminLevel: AdminLevel;
      authCode?: string;
    }): LoginStepResult => {
      const name = sanitizeText(input.name, 120);
      const email = sanitizeEmail(input.email);
      const phone = input.phone ? sanitizeText(input.phone, 30) : undefined;
      const department = input.department ? sanitizeText(input.department, 80) : undefined;
      if (!name) return fail('Enter your full name.');
      if (!isValidEmail(email)) return fail('Enter a valid work email address.');
      if (input.password.length < 8) return fail('Password must be at least 8 characters.');
      if (state.users.some((u) => u.email.toLowerCase() === email)) {
        return fail('An account with this work email already exists.');
      }
      if (input.adminLevel === 'super_admin') {
        const code = (input.authCode || '').trim().toUpperCase();
        if (!code || !code.startsWith('MERP-')) {
          return fail('Enter a valid Super Admin authorization code (e.g. MERP-SUPER-2026).');
        }
      }

      const newUser: User = {
        id: uid('u'),
        name,
        email,
        password: input.password,
        role: 'admin',
        adminLevel: input.adminLevel,
        department: department || (input.adminLevel === 'super_admin' ? 'Executive Governance' : 'Academy Operations'),
        verified: true,
        active: true,
        createdAt: now(),
        phone,
        bio: `${input.adminLevel === 'super_admin' ? 'Super Administrator' : 'Administrator'} · ${department || 'MERP Academy'}`,
      };

      setState((s) => {
        const next: State = {
          ...s,
          users: [newUser, ...s.users],
          sessionUserId: s.settings.requireAdminOtp ? null : newUser.id,
          pendingOtpEmail: s.settings.requireAdminOtp ? newUser.email : null,
        };
        return audit(
          next,
          {
            action: 'user.activated',
            target: `${newUser.name} (${newUser.adminLevel === 'super_admin' ? 'Super Admin' : 'Admin'})`,
            link: '/profile',
          },
          newUser.name,
        );
      });

      if (state.settings.requireAdminOtp) {
        dispatchEmail(newUser.email, 'admin.otp', {
          name: newUser.name,
          academy: state.settings.platformName,
          code: '123456',
        });
        return { ok: true, requiresOtp: true, email: newUser.email };
      }

      return { ok: true, requiresOtp: false, data: newUser };
    },
    [state.users, state.settings.requireAdminOtp, state.settings.platformName],
  );

  const requestReset = useCallback((email: string) => {
    const clean = email.trim().toLowerCase();
    setState((s) => ({ ...s, resetEmail: clean }));
    const u = state.users.find((x) => x.email.toLowerCase() === clean);
    dispatchEmail(clean, 'admin.password_reset', { name: u?.name || 'Administrator', academy: state.settings.platformName });
  }, [state.users, state.settings.platformName]);

  const resetPassword = useCallback((password: string): Result => {
    if (!state.resetEmail) return fail('Your reset link has expired. Request a new one.');
    setState((s) => ({ ...s, users: s.users.map((u) => (u.email === s.resetEmail ? { ...u, password } : u)), resetEmail: null }));
    return { ok: true };
  }, [state.resetEmail]);

  /* ---------- Admin Profile & Security ---------- */
  const updateProfile = useCallback((patch: Partial<Pick<User, 'name' | 'phone' | 'bio'>>) => {
    setState((s) => ({
      ...s,
      users: s.users.map((u) => (u.id === s.sessionUserId ? { ...u, ...patch } : u)),
    }));
  }, []);

  const changePassword = useCallback((current: string, next: string): Result => {
    if (!user || user.password !== current) return fail('Your current password is incorrect.');
    setState((s) => ({
      ...s,
      users: s.users.map((u) => (u.id === s.sessionUserId ? { ...u, password: next } : u)),
    }));
    return { ok: true };
  }, [user]);

  /* ---------- Reviews ---------- */
  const markUnderReview = useCallback((submissionId: string) => {
    setState((s) => {
      const sub = s.submissions.find((x) => x.id === submissionId);
      if (!sub || sub.review) return s;
      const key = k(sub.userId, sub.activityId);
      if (s.tasks[key]?.status !== 'submitted') return s;
      return { ...s, tasks: { ...s.tasks, [key]: { ...s.tasks[key], status: 'under_review', updatedAt: now() } } };
    });
  }, []);

  const reviewSubmission = useCallback((submissionId: string, review: Omit<Review, 'reviewedAt' | 'reviewer'>, reviewer = 'Tunde Adeyemi') => {
    setState((s) => {
      const sub = s.submissions.find((x) => x.id === submissionId);
      if (!sub) return s;
      const ref = findActivity(sub.activityId);
      const key = k(sub.userId, sub.activityId);
      const next: State = {
        ...s,
        submissions: s.submissions.map((x) => (x.id === submissionId ? { ...x, review: { ...review, reviewedAt: now(), reviewer } } : x)),
        tasks: { ...s.tasks, [key]: { ...(s.tasks[key] || { startedAt: now() }), status: review.decision === 'approved' ? 'approved' : 'revision_required', updatedAt: now() } },
      };
      const student = s.users.find((u) => u.id === sub.userId);
      if (student) {
        dispatchEmail(student.email, 'submission.reviewed', {
          studentName: student.name,
          taskTitle: ref?.activity.title || 'Assignment',
          courseTitle: ref?.course.title || '',
          decision: review.decision === 'approved' ? 'Approved' : 'Revision requested',
          score: `${review.score} / ${review.maxScore}`,
          reviewer,
        });
      }
      lmsConnector.emit('submission.reviewed', reviewer, {
        submissionId: sub.id,
        userId: sub.userId,
        courseId: sub.courseId,
        decision: review.decision,
        score: review.score,
      });
      return audit(next, { action: review.decision === 'approved' ? 'review.approved' : 'review.revision', target: `${student?.name || 'Student'} · ${ref?.activity.title}`, detail: `Score ${review.score}/${review.maxScore}`, link: `/assignments/${sub.id}` }, reviewer);
    });
  }, []);

  /* ---------- Notifications ---------- */
  const markRead = useCallback((id: string) => setState((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })), []);
  const markAllRead = useCallback((to: string) => setState((s) => ({ ...s, notifications: s.notifications.map((n) => (n.to === to ? { ...n, read: true } : n)) })), []);

  /* ---------- Courses, Students, Live, Payments, Certificates, Settings ---------- */
  const saveCourse = useCallback((course: Course) => {
    setState((s) => {
      const prev = s.courses.find((c) => c.id === course.id);
      let next: State = { ...s, courses: prev ? s.courses.map((c) => (c.id === course.id ? course : c)) : [...s.courses, course] };
      const link = `/courses/${course.id}`;
      if (!prev) return audit(next, { action: 'course.created', target: course.title, link });
      if (prev.price !== course.price) next = audit(next, { action: 'course.price', target: course.title, detail: `₦${prev.price.toLocaleString()} → ₦${course.price.toLocaleString()}`, link });
      if (prev.status !== course.status) next = audit(next, { action: 'course.status', target: course.title, detail: `${prev.status} → ${course.status}`, link });
      if (prev.price === course.price && prev.status === course.status) next = audit(next, { action: 'course.updated', target: course.title, link });
      const actor = s.users.find((u) => u.id === s.sessionUserId)?.name || 'Admin';
      lmsConnector.emit(course.status === 'published' ? 'curriculum.published' : 'course.synced', actor, {
        courseId: course.id,
        slug: course.slug,
        status: course.status,
        modulesCount: course.modules.length,
        toolsCount: course.tools?.length || 0,
      });
      return next;
    });
    return course.id;
  }, []);

  const setCourseStatus = useCallback((courseId: string, status: Course['status']) => {
    setState((s) => {
      const prev = s.courses.find((c) => c.id === courseId);
      if (!prev || prev.status === status) return s;
      const next = { ...s, courses: s.courses.map((c) => (c.id === courseId ? { ...c, status } : c)) };
      const actor = s.users.find((u) => u.id === s.sessionUserId)?.name || 'Admin';
      lmsConnector.emit('course.synced', actor, { courseId, slug: prev.slug, status });
      return audit(next, { action: 'course.status', target: prev.title, detail: `${prev.status} → ${status}`, link: `/courses/${courseId}` });
    });
  }, []);

  const activityHasRecords = useCallback((activityId: string) =>
    Object.keys(state.lessons).some((key) => key.endsWith(':' + activityId)) || Object.keys(state.tasks).some((key) => key.endsWith(':' + activityId)) || state.submissions.some((x) => x.activityId === activityId),
  [state.lessons, state.tasks, state.submissions]);

  const setUserActive = useCallback((userId: string, active: boolean) => {
    setState((s) => {
      const name = s.users.find((u) => u.id === userId)?.name || 'Student';
      const next = { ...s, users: s.users.map((u) => (u.id === userId ? { ...u, active } : u)) };
      return audit(next, { action: active ? 'user.activated' : 'user.deactivated', target: name, link: `/students/${userId}` });
    });
  }, []);

  const saveLiveClass = useCallback((lc: LiveClass, notifyStudents = true) => {
    setState((s) => {
      const exists = s.liveClasses.some((x) => x.id === lc.id);
      let next: State = { ...s, liveClasses: exists ? s.liveClasses.map((x) => (x.id === lc.id ? lc : x)) : [...s.liveClasses, lc] };
      next = audit(next, { action: exists ? 'live.updated' : 'live.scheduled', target: lc.title, link: '/live-classes' });
      if (notifyStudents) {
        const course = getCourseById(lc.courseId);
        const when = new Date(lc.startsAt).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        s.enrolments.filter((e) => e.courseId === lc.courseId).forEach((e) => {
          const st = s.users.find((u) => u.id === e.userId);
          if (st) dispatchEmail(st.email, 'live.scheduled', { studentName: st.name, courseTitle: course?.title || '', sessionTitle: lc.title, startsAt: when, host: lc.host });
        });
      }
      return next;
    });
  }, []);

  const cancelLiveClass = useCallback((id: string) => {
    setState((s) => {
      const lc = s.liveClasses.find((x) => x.id === id);
      if (!lc) return s;
      const next: State = { ...s, liveClasses: s.liveClasses.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)) };
      return audit(next, { action: 'live.cancelled', target: lc.title, link: '/live-classes' });
    });
  }, []);

  const setLiveRecording = useCallback((id: string, url: string) => {
    setState((s) => {
      const lc = s.liveClasses.find((x) => x.id === id);
      if (!lc) return s;
      const clean = url.trim();
      const next: State = { ...s, liveClasses: s.liveClasses.map((x) => (x.id === id ? { ...x, recordingUrl: clean || undefined, recording: !!clean } : x)) };
      return audit(next, { action: 'live.recording', target: lc.title, detail: clean ? 'Recording added' : 'Recording removed', link: '/live-classes' });
    });
  }, []);

  const refundPayment = useCallback((ref: string, reason: string, removeAccess: boolean): Result => {
    const p = state.payments.find((x) => x.ref === ref);
    if (!p || p.status !== 'success') return fail('Only successful payments can be refunded.');
    setState((s) => {
      const by = s.users.find((u) => u.id === s.sessionUserId)?.name || 'Admin';
      const course = getCourseById(p.courseId);
      const student = s.users.find((u) => u.id === p.userId);
      let next: State = { ...s, payments: s.payments.map((x) => (x.ref === ref ? { ...x, status: 'refunded', refund: { at: now(), reason: reason.trim(), accessRemoved: removeAccess, by } } : x)) };
      if (removeAccess) {
        next = {
          ...next,
          enrolments: next.enrolments.filter((e) => !(e.userId === p.userId && e.courseId === p.courseId)),
          certificates: next.certificates.map((c) => (c.userId === p.userId && c.courseId === p.courseId && c.status === 'valid' ? { ...c, status: 'revoked', revokedAt: now().slice(0, 10) } : c)),
        };
      }
      if (student) dispatchEmail(student.email, 'payment.refunded', { studentName: student.name, courseTitle: course?.title || '', reference: p.ref, amount: `₦${p.amount.toLocaleString()}` });
      return audit(next, { action: 'payment.refunded', target: `${student?.name || 'Student'} · ${course?.title}`, detail: `₦${p.amount.toLocaleString()} · ${removeAccess ? 'access removed' : 'access kept'}${reason.trim() ? ` · ${reason.trim()}` : ''}`, link: '/payments' });
    });
    return { ok: true };
  }, [state.payments]);

  const revokeCertificate = useCallback((id: string) => {
    setState((s) => {
      const c = s.certificates.find((x) => x.id === id);
      const next: State = { ...s, certificates: s.certificates.map((x) => (x.id === id ? { ...x, status: 'revoked', revokedAt: now().slice(0, 10) } : x)) };
      return c ? audit(next, { action: 'certificate.revoked', target: `${c.studentName} · ${id}`, link: '/certificates' }) : next;
    });
  }, []);

  const reinstateCertificate = useCallback((id: string) => {
    setState((s) => {
      const c = s.certificates.find((x) => x.id === id);
      const next: State = { ...s, certificates: s.certificates.map((x) => (x.id === id ? { ...x, status: 'valid', revokedAt: undefined } : x)) };
      return c ? audit(next, { action: 'certificate.reinstated', target: `${c.studentName} · ${id}`, link: '/certificates' }) : next;
    });
  }, []);

  const issueCertificate = useCallback((userId: string, courseId: string) => {
    setState((s) => {
      if (s.certificates.some((c) => c.userId === userId && c.courseId === courseId && c.status === 'valid')) return s;
      const course = getCourseById(courseId);
      const student = s.users.find((u) => u.id === userId);
      const name = student?.name || 'Student';
      const id = `MERP-${COURSE_CODE[courseId] || 'GN'}-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000)}`;
      const next = { ...s, certificates: [{ id, userId, studentName: name, courseId, issuedAt: now().slice(0, 10), status: 'valid' as const }, ...s.certificates] };
      if (student) dispatchEmail(student.email, 'certificate.issued', { studentName: name, courseTitle: course?.title || '', certificateId: id, academy: s.settings.platformName });
      return audit(next, { action: 'certificate.issued', target: `${name} · ${course?.title}`, detail: 'Manual issue (override)', link: '/certificates' });
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => setState((s) => {
    const changed = (Object.keys(patch) as (keyof Settings)[]).filter((key) => patch[key] !== s.settings[key]);
    const next = { ...s, settings: { ...s.settings, ...patch } };
    return changed.length ? audit(next, { action: 'settings.updated', target: 'Platform settings', detail: changed.join(', '), link: '/settings' }) : next;
  }), []);

  const resetDemo = useCallback(() => setState(buildSeed()), []);

  const sendLearnerFollowUp = useCallback(
    (input: { userId?: string; courseId: string; subject: string; message: string; channel: 'email_and_lms' | 'lms_only' }) => {
      const actor = user?.name || 'Administrator';
      const course = state.courses.find((c) => c.id === input.courseId);
      const targetUser = input.userId ? state.users.find((u) => u.id === input.userId) : undefined;
      lmsConnector.emit('learner.followup_sent', actor, {
        courseId: input.courseId,
        courseTitle: course?.title,
        userId: input.userId || 'stalled_cohort',
        recipientName: targetUser?.name || 'Stalled learners',
        subject: input.subject,
        message: input.message,
        channel: input.channel,
      });
      if (input.channel === 'email_and_lms' && targetUser?.email) {
        sendTransactionalEmail({
          to: targetUser.email,
          templateId: 'submission.reviewed',
          vars: {
            studentName: targetUser.name,
            courseTitle: course?.title || 'Course',
            taskTitle: input.subject,
            decision: 'Check-in',
            score: '—',
            reviewer: actor,
          },
        });
      }
    },
    [state.courses, state.users, user?.name],
  );

  const generateOnboardingLink = useCallback(
    (input: { kind: OnboardingKind; label: string; expiresInDays?: number }): OnboardingInvite => {
      const id = uid('inv');
      const days = input.expiresInDays ?? 14;
      const invite: OnboardingInvite = {
        id,
        token: createOnboardingToken(id, input.kind, days),
        kind: input.kind,
        label: sanitizeText(input.label, 120) || (input.kind === 'corporate' ? 'Corporate Onboarding Link' : 'Individual Onboarding Link'),
        createdBy: user?.name || 'Administrator',
        createdAt: now(),
        expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(),
        usedCount: 0,
      };
      setState((s) => ({ ...s, onboardingInvites: [invite, ...(s.onboardingInvites || [])] }));
      return invite;
    },
    [user?.name],
  );

  const submitCompanyOnboarding = useCallback(
    (input: {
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
      inviteToken?: string;
      consentAccepted: boolean;
    }): Result<CompanyPartner> => {
      if (!input.consentAccepted) return fail('Please accept the data protection & confidentiality consent.');
      const name = sanitizeText(input.name, 140);
      const industry = sanitizeText(input.industry, 100);
      const contactName = sanitizeText(input.contactName, 120);
      const contactRole = sanitizeText(input.contactRole, 120);
      const email = sanitizeEmail(input.email);
      const phone = sanitizeText(input.phone, 30);
      if (!name) return fail(input.kind === 'corporate' ? 'Enter the organization name.' : 'Enter your full name.');
      if (!contactName) return fail('Enter a primary contact name.');
      if (!isValidEmail(email)) return fail('Enter a valid work email address.');
      if (!isValidPhone(phone)) return fail('Enter a valid phone number.');
      if (!input.courseIds.length) return fail('Select at least one training program.');

      const refNum = Math.floor(4200 + Math.random() * 5700);
      const partner: CompanyPartner = {
        id: uid('comp'),
        kind: input.kind,
        name,
        industry: industry || 'Technology',
        registrationId: input.registrationId ? sanitizeText(input.registrationId, 60) : undefined,
        contactName,
        contactRole: contactRole || (input.kind === 'corporate' ? 'Training Coordinator' : 'Individual Learner'),
        email,
        phone,
        seatsRequested: Math.max(1, Math.min(5000, Number(input.seatsRequested) || 1)),
        courseIds: input.courseIds,
        preferredCohort: sanitizeText(input.preferredCohort, 80) || 'Next Available Cohort',
        notes: input.notes ? sanitizeMultilineText(input.notes, 1000) : undefined,
        status: 'pending_review',
        consentAcceptedAt: now(),
        submittedAt: now(),
        referenceCode: `MERP-${input.kind === 'corporate' ? 'ORG' : 'IND'}-${refNum}`,
      };

      setState((s) => {
        let next: State = {
          ...s,
          companies: [partner, ...(s.companies || [])],
          onboardingInvites: (s.onboardingInvites || []).map((inv) =>
            inv.token === input.inviteToken ? { ...inv, usedCount: inv.usedCount + 1 } : inv,
          ),
        };
        next = notify(next, {
          to: 'admin',
          kind: 'registration',
          title: 'New onboarding submission',
          body: `${partner.name} (${partner.seatsRequested} seat${partner.seatsRequested > 1 ? 's' : ''}) · ${maskEmail(partner.email)}`,
          link: '/companies',
        });
        return audit(
          next,
          {
            action: 'company.onboarded',
            target: partner.name,
            detail: `${partner.seatsRequested} seat${partner.seatsRequested > 1 ? 's' : ''} · ${partner.referenceCode}`,
            link: '/companies',
          },
          partner.contactName,
        );
      });

      lmsConnector.emit('company.onboarded', partner.contactName, {
        companyId: partner.id,
        referenceCode: partner.referenceCode,
        kind: partner.kind,
        seatsRequested: partner.seatsRequested,
        courseIds: partner.courseIds,
      });

      return { ok: true, data: partner };
    },
    [],
  );

  const updateCompanyStatus = useCallback((companyId: string, status: CompanyStatus) => {
    setState((s) => {
      const target = (s.companies || []).find((c) => c.id === companyId);
      if (!target || target.status === status) return s;
      const next: State = {
        ...s,
        companies: s.companies.map((c) => (c.id === companyId ? { ...c, status } : c)),
      };
      const actor = s.users.find((u) => u.id === s.sessionUserId)?.name || 'Administrator';
      lmsConnector.emit('company.status_changed', actor, { companyId, name: target.name, status });
      return audit(next, {
        action: 'company.status',
        target: target.name,
        detail: `${target.status.replace('_', ' ')} → ${status.replace('_', ' ')}`,
        link: '/companies',
      });
    });
  }, []);

  const sendEmailCampaign = useCallback(
    (input: {
      category: EmailCampaignCategory;
      audience: EmailAudience;
      audienceLabel: string;
      recipientEmails: string[];
      subject: string;
      greeting: string;
      body: string;
    }): Result<EmailCampaign> => {
      const subject = sanitizeText(input.subject, 200);
      const greeting = sanitizeText(input.greeting, 160);
      const body = sanitizeMultilineText(input.body, 4000);
      if (!subject) return fail('Enter an email subject.');
      if (!body) return fail('Write the email body before sending.');
      const cleanEmails = input.recipientEmails.map(sanitizeEmail).filter(isValidEmail);
      if (!cleanEmails.length) return fail('No valid recipient email addresses found for this audience.');

      const sender = user?.name || 'MERP Academy Management';
      const campaign: EmailCampaign = {
        id: uid('camp'),
        category: input.category,
        audience: input.audience,
        audienceLabel: sanitizeText(input.audienceLabel, 80),
        recipientCount: cleanEmails.length,
        subject,
        greeting: greeting || 'Dear Team,',
        body,
        sentBy: sender,
        sentAt: now(),
        status: 'sent',
      };

      cleanEmails.slice(0, 20).forEach((email) => {
        sendTransactionalEmail({
          to: email,
          templateId: 'submission.reviewed',
          vars: {
            studentName: greeting.replace(/^Dear\s+/i, '').replace(/,$/, '') || 'Partner',
            courseTitle: subject,
            taskTitle: subject,
            decision: input.category === 'new_month' ? 'New Month Wishes' : 'Announcement',
            score: '—',
            reviewer: sender,
          },
        });
      });

      setState((s) => {
        const next: State = {
          ...s,
          emailCampaigns: [campaign, ...(s.emailCampaigns || [])],
        };
        return audit(
          next,
          {
            action: 'email.campaign_sent',
            target: campaign.subject,
            detail: `${campaign.audienceLabel} (${campaign.recipientCount} recipients)`,
            link: '/email-portal',
          },
          sender,
        );
      });

      lmsConnector.emit('email.campaign_sent', sender, {
        campaignId: campaign.id,
        category: campaign.category,
        audience: campaign.audience,
        recipientCount: campaign.recipientCount,
      });

      return { ok: true, data: campaign };
    },
    [user?.name],
  );

  return {
    state, user, login, registerAdmin, verifyAdminOtp, resendAdminOtp, cancelOtp, logout, requestReset, resetPassword,
    updateProfile, changePassword,
    markUnderReview, reviewSubmission, markRead, markAllRead, resetDemo,
    saveCourse, setCourseStatus, activityHasRecords, setUserActive, sendLearnerFollowUp,
    generateOnboardingLink, submitCompanyOnboarding, updateCompanyStatus, sendEmailCampaign,
    saveLiveClass, cancelLiveClass, setLiveRecording, refundPayment,
    revokeCertificate, reinstateCertificate, issueCertificate, updateSettings,
  };
}

export type Store = ReturnType<typeof useStoreValue>;
const StoreCtx = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be used inside AppStoreProvider');
  return ctx;
}

export { COURSES };
