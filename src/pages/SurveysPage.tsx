import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown, ArrowLeft, ArrowUp, BarChart3, Bot, CalendarDays, Check, Copy, Download, ExternalLink,
  Eye, FilePlus2, FileUp, GripVertical, MessageSquareQuote, Plus, Send, Sparkles, Star, Target,
  Trash2, Users, X,
} from 'lucide-react';
import {
  Badge, Button, Card, EmptyState, PageHeader, ProgressBar, Select, TextInput, useModal,
  useToast,
} from '@/components/ui';
import { getActionMeta, getTriggerMeta } from '@/lib/automationCatalog';
import {
  backendApi,
  type AutomationRuleItem,
  type BackendCourse,
  type CourseAnalyticsSummary,
  type FormFieldDef,
  type FormSubmissionItem,
  type RegistrationFormItem,
} from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { ApiError } from '@/lib/http';
import { parseSurveyDocument } from '@/lib/surveyParser';

const RATING_SCALE = [
  '1 - Very Dissatisfied',
  '2 - Dissatisfied',
  '3 - Neutral',
  '4 - Satisfied',
  '5 - Very Satisfied',
];

interface SurveyTemplate {
  id: string;
  label: string;
  tagline: string;
  icon: typeof Star;
  iconTone: string;
  title: string;
  description: string;
  fields: FormFieldDef[];
}

const SURVEY_TEMPLATES: SurveyTemplate[] = [
  {
    id: 'course-csat',
    label: 'Course Feedback',
    tagline: 'Ratings, pacing & suggestions',
    icon: Star,
    iconTone: 'bg-brand-subtle text-fg-brand',
    title: 'Course & Instructor Satisfaction',
    description: 'Share your experience to help us make this course even better.',
    fields: [
      { id: 'overall_rating', label: 'How would you rate this course overall?', type: 'select', options: RATING_SCALE, required: true },
      { id: 'pace', label: 'How was the course pacing?', type: 'select', options: ['Too slow', 'Just right', 'Too fast'], required: true },
      { id: 'recommend', label: 'Would you recommend this course to a friend?', type: 'checkbox', required: false },
      { id: 'improvements', label: 'Any suggestions for improvement?', type: 'textarea', required: false },
    ],
  },
  {
    id: 'event-feedback',
    label: 'Event Feedback',
    tagline: 'Live session & speaker check-in',
    icon: CalendarDays,
    iconTone: 'bg-tint-info text-fg-info',
    title: 'Live Session Feedback',
    description: 'Tell us what you enjoyed most from today’s session.',
    fields: [
      { id: 'session_rating', label: 'How valuable was today’s session?', type: 'select', options: RATING_SCALE, required: true },
      { id: 'best_part', label: 'What was your biggest takeaway?', type: 'text', required: true },
      { id: 'suggestions', label: 'What topic should we cover next?', type: 'textarea', required: false },
    ],
  },
  {
    id: 'learner-needs',
    label: 'Learner Goals',
    tagline: 'Skill level & study goals',
    icon: Target,
    iconTone: 'bg-tint-success text-fg-success',
    title: 'Learner Goals Check-In',
    description: 'Help us tailor the learning experience to your goals.',
    fields: [
      { id: 'experience_level', label: 'What is your current experience level?', type: 'select', options: ['Beginner', 'Intermediate', 'Advanced'], required: true },
      { id: 'primary_goal', label: 'What is your main goal for joining?', type: 'text', required: true },
      { id: 'weekly_hours', label: 'How much time can you dedicate weekly?', type: 'select', options: ['Under 5 hours', '5–10 hours', '10+ hours'], required: true },
    ],
  },
  {
    id: 'blank',
    label: 'Blank Survey',
    tagline: 'Start fresh with your own questions',
    icon: FilePlus2,
    iconTone: 'bg-subtle text-fg-secondary',
    title: '',
    description: '',
    fields: [
      { id: 'overall_rating', label: 'How was your experience?', type: 'select', options: RATING_SCALE, required: true },
    ],
  },
];

type FriendlyQuestionType = 'rating' | 'choice' | 'long_text' | 'short_text' | 'yes_no';

function friendlyTypeLabel(field: FormFieldDef): string {
  if (field.type === 'select') {
    const isRating =
      field.options?.length === 5 && field.options.every((o, i) => o.startsWith(`${i + 1} -`));
    return isRating ? '1–5 Rating' : 'Multiple Choice';
  }
  if (field.type === 'checkbox') return 'Yes / No';
  if (field.type === 'textarea') return 'Written Answer';
  return 'Short Answer';
}

export default function SurveysPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();
  const newQuestionInputRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<'list' | 'builder' | 'automation'>('list');
  const [title, setTitle] = useState(SURVEY_TEMPLATES[0].title);
  const [description, setDescription] = useState(SURVEY_TEMPLATES[0].description);
  const [fields, setFields] = useState<FormFieldDef[]>(SURVEY_TEMPLATES[0].fields);
  const [selectedTemplateId, setSelectedTemplateId] = useState('course-csat');

  const [newLabel, setNewLabel] = useState('');
  const [newLabelError, setNewLabelError] = useState('');
  const [newType, setNewType] = useState<FriendlyQuestionType>('rating');
  const [newChoices, setNewChoices] = useState('Excellent, Good, Fair');
  const [parsingDoc, setParsingDoc] = useState(false);
  const [docDropActive, setDocDropActive] = useState(false);

  const [draggedFieldId, setDraggedFieldId] = useState<string | null>(null);
  const [dragOverFieldId, setDragOverFieldId] = useState<string | null>(null);

  const [selectedSurveyId, setSelectedSurveyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | FormSubmissionItem['status']>('ALL');

  // Course-synced survey & progress automation state
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseAnalytics, setCourseAnalytics] = useState<CourseAnalyticsSummary | null>(null);
  const [courseRules, setCourseRules] = useState<AutomationRuleItem[]>([]);
  const [autoTrigger, setAutoTrigger] = useState('course.completed');
  const [autoAudience, setAutoAudience] = useState<'ALL_STUDENTS' | 'AT_RISK_LEARNERS'>('ALL_STUDENTS');
  const [generatingCourseSurvey, setGeneratingCourseSurvey] = useState(false);
  const [creatingRule, setCreatingRule] = useState(false);
  const [sendingFeedback, setSendingFeedback] = useState(false);

  useEffect(() => {
    if (viewMode !== 'automation') return;
    backendApi.admin
      .listOrgCourses({ page: 1, limit: 50 })
      .then((res) => {
        setCourses(res.items);
        if (res.items[0]) {
          setSelectedCourseId((prev) => prev || res.items[0].id);
        }
      })
      .catch(() => setCourses([]));
  }, [viewMode]);

  useEffect(() => {
    if (viewMode !== 'automation' || !selectedCourseId) return;
    Promise.all([
      backendApi.analytics.getCourseAnalytics(selectedCourseId).catch(() => null),
      backendApi.automation.listRules(selectedCourseId).catch(() => []),
    ]).then(([analytics, rules]) => {
      setCourseAnalytics(analytics);
      setCourseRules(rules);
    });
  }, [viewMode, selectedCourseId]);

  const { data: formsData, isFetching } = useQuery({
    queryKey: ['forms'],
    queryFn: () => backendApi.forms.list({ page: 1, limit: 50 }),
  });

  const surveys = useMemo(
    () => (formsData?.items ?? []).filter((f) => f.type === 'SURVEY'),
    [formsData?.items],
  );

  const activeSurvey = useMemo(
    () => surveys.find((s) => s.id === selectedSurveyId) ?? surveys[0] ?? null,
    [surveys, selectedSurveyId],
  );

  const { data: submissionsData, isFetching: isFetchingSubmissions } = useQuery({
    queryKey: ['forms', 'submissions', activeSurvey?.id],
    queryFn: () => backendApi.forms.listSubmissions(activeSurvey!.id),
    enabled: Boolean(activeSurvey?.id),
  });

  const submissions = submissionsData?.items ?? [];
  const filteredSubmissions = useMemo(
    () => (statusFilter === 'ALL' ? submissions : submissions.filter((s) => s.status === statusFilter)),
    [submissions, statusFilter],
  );

  const totalResponses = useMemo(
    () => surveys.reduce((sum, s) => sum + (s._count?.submissions ?? 0), 0),
    [surveys],
  );
  const publishedCount = useMemo(() => surveys.filter((s) => s.isPublished).length, [surveys]);

  const questionBreakdown = useMemo(() => {
    if (!activeSurvey || submissions.length === 0) return [];
    return activeSurvey.fieldsJson
      .filter((f) => f.type === 'select' || f.type === 'checkbox')
      .map((field) => {
        const counts = new Map<string, number>();
        for (const s of submissions) {
          const raw = s.answersJson?.[field.id];
          const key = field.type === 'checkbox' ? (raw ? 'Yes' : 'No') : String(raw ?? 'No answer');
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return {
          id: field.id,
          label: field.label,
          entries: Array.from(counts.entries()).sort((a, b) => b[1] - a[1]),
        };
      });
  }, [activeSurvey, submissions]);

  const createMutation = useMutation({
    mutationFn: () =>
      backendApi.forms.create({
        title: title.trim(),
        type: 'SURVEY',
        description: description.trim() || undefined,
        fields,
        isPublished: true,
      }),
    onSuccess: (created) => {
      setViewMode('list');
      setSelectedSurveyId(created.id);
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
      const publicUrl = `${window.location.origin}/f/${created.slug}`;
      void modal.response({
        tone: 'success',
        badge: 'Live Survey',
        title: 'Your Survey Is Ready',
        message: 'Share this link with your learners or attendees to start collecting responses.',
        details: [
          { label: 'Survey', value: created.title },
          { label: 'Questions', value: `${created.fieldsJson.length}` },
          { label: 'Status', value: 'Live & ready to share' },
        ],
        copyLink: { url: publicUrl, label: 'Copy Survey Link' },
      });
    },
    onError: (err) => {
      void modal.response({
        tone: 'danger',
        title: 'Could Not Publish Survey',
        message: err instanceof ApiError ? err.message : 'Unable to create survey.',
      });
    },
  });

  const applyTemplate = (tpl: SurveyTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTitle(tpl.title);
    setDescription(tpl.description);
    setFields(tpl.fields);
    setNewLabelError('');
  };

  const handleImportDocument = async (file: File | undefined) => {
    if (!file) return;
    setParsingDoc(true);
    try {
      const parsed = await parseSurveyDocument(file);
      setSelectedTemplateId('custom');
      setTitle(parsed.title);
      setDescription(parsed.description);
      setFields(parsed.fields);
      setViewMode('builder');
      toast(`Loaded ${parsed.fields.length} questions from "${file.name}"`);
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Could Not Read Document',
        message: err instanceof Error ? err.message : 'Please upload a .txt, .md, .csv, or .json file.',
      });
    } finally {
      setParsingDoc(false);
    }
  };

  const addQuestion = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) {
      setNewLabelError('Please type a question first.');
      newQuestionInputRef.current?.focus();
      return;
    }
    setNewLabelError('');
    const id = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 32);

    let type: FormFieldDef['type'] = 'text';
    let options: string[] | undefined;

    if (newType === 'rating') {
      type = 'select';
      options = RATING_SCALE;
    } else if (newType === 'choice') {
      type = 'select';
      options = newChoices
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (options.length === 0) options = ['Option 1', 'Option 2'];
    } else if (newType === 'long_text') {
      type = 'textarea';
    } else if (newType === 'yes_no') {
      type = 'checkbox';
    }

    setFields((prev) => [
      ...prev,
      {
        id: `${id || 'q'}_${Date.now()}`,
        label: trimmed,
        type,
        options,
        required: newType !== 'long_text',
      },
    ]);
    setNewLabel('');
    toast('Question added', 'neutral');
    newQuestionInputRef.current?.focus();
  };

  const moveField = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDropField = (targetId: string) => {
    if (!draggedFieldId || draggedFieldId === targetId) {
      setDraggedFieldId(null);
      setDragOverFieldId(null);
      return;
    }
    setFields((prev) => {
      const fromIdx = prev.findIndex((f) => f.id === draggedFieldId);
      const toIdx = prev.findIndex((f) => f.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggedFieldId(null);
    setDragOverFieldId(null);
  };

  const handleTogglePublish = async (survey: RegistrationFormItem) => {
    try {
      await backendApi.forms.togglePublish(survey.id, !survey.isPublished);
      toast(survey.isPublished ? 'Survey moved to Draft' : 'Survey is now Live');
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Update Failed',
        message: err instanceof ApiError ? err.message : 'Unable to update survey status.',
      });
    }
  };

  const handleDeleteSurvey = async (survey: RegistrationFormItem) => {
    const ok = await modal.confirm({
      tone: 'danger',
      badge: 'Delete Survey',
      title: 'Delete This Survey?',
      message: 'This will remove the survey and deactivate its public link.',
      confirmLabel: 'Delete Survey',
      details: [
        { label: 'Survey', value: survey.title },
        { label: 'Responses', value: `${survey._count?.submissions ?? 0}` },
      ],
    });
    if (!ok) return;
    try {
      await backendApi.forms.remove(survey.id);
      if (selectedSurveyId === survey.id) setSelectedSurveyId(null);
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
      toast('Survey deleted');
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Delete Failed',
        message: err instanceof ApiError ? err.message : 'Unable to delete survey.',
      });
    }
  };

  const handleAutoGenerateCourseSurvey = async () => {
    const baseCourse = courses.find((c) => c.id === selectedCourseId);
    if (!baseCourse) return;
    setGeneratingCourseSurvey(true);
    try {
      const detail = await backendApi.courses.getById(baseCourse.id).catch(() => baseCourse);
      const moduleNames = (detail.modules ?? []).slice(0, 3).map((m) => m.title);
      const courseFields: FormFieldDef[] = [
        {
          id: 'course_overall_rating',
          label: `How would you rate "${detail.title}" overall?`,
          type: 'select',
          options: RATING_SCALE,
          required: true,
        },
        ...moduleNames.map((modTitle, idx) => ({
          id: `module_clarity_${idx + 1}`,
          label: `How clear was "${modTitle}"?`,
          type: 'select' as const,
          options: ['Very Clear', 'Clear', 'Needs More Examples', 'Too Fast'],
          required: true,
        })),
        {
          id: 'practical_confidence',
          label: 'Do you feel confident applying what you learned?',
          type: 'checkbox',
          required: false,
        },
        {
          id: 'course_content_feedback',
          label: 'What specific part of the course content should we improve?',
          type: 'textarea',
          required: false,
        },
      ];

      const created = await backendApi.forms.create({
        title: `${detail.title} — Course Content Feedback`,
        type: 'SURVEY',
        description: `Automated learner feedback survey for ${detail.title} (${detail.category}).`,
        fields: courseFields,
        isPublished: true,
      });

      setSelectedSurveyId(created.id);
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
      const publicUrl = `${window.location.origin}/f/${created.slug}`;
      void modal.response({
        tone: 'success',
        badge: 'Course Survey Generated',
        title: 'Course-Synced Survey Live',
        message: `Auto-generated ${courseFields.length} structured questions tailored to "${detail.title}" and its curriculum modules.`,
        details: [
          { label: 'Course', value: detail.title },
          { label: 'Questions', value: String(courseFields.length) },
          { label: 'Status', value: 'Live & ready to share' },
        ],
        copyLink: { url: publicUrl, label: 'Copy Survey Link' },
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Auto-Generation Failed',
        message: err instanceof ApiError ? err.message : 'Unable to generate course survey.',
      });
    } finally {
      setGeneratingCourseSurvey(false);
    }
  };

  const handleActivateProgressAutomation = async () => {
    if (!selectedCourseId) return;
    setCreatingRule(true);
    try {
      const surveyLink = activeSurvey
        ? `${window.location.origin}/f/${activeSurvey.slug}`
        : `${window.location.origin}/surveys`;
      const tMeta = getTriggerMeta(autoTrigger);
      const isInactivity = tMeta.category === 'INACTIVITY_RETENTION';
      await backendApi.automation.createRule(selectedCourseId, {
        trigger: autoTrigger,
        actionType: isInactivity ? 'SEND_INACTIVITY_CHECKIN' : 'SEND_SURVEY_FEEDBACK',
        configJson: {
          surveyId: activeSurvey?.id ?? null,
          surveyUrl: surveyLink,
          includeProgressFeedback: true,
        },
      });
      const updated = await backendApi.automation.listRules(selectedCourseId).catch(() => []);
      setCourseRules(updated);
      void modal.response({
        tone: 'success',
        badge: isInactivity ? 'Inactivity Check-In' : 'Course Progress',
        title: 'Progress Survey Automation Enabled',
        message: 'Learners will automatically receive this course feedback survey and progress update when they reach the milestone.',
        details: [
          { label: 'Trigger Milestone', value: tMeta.label },
          { label: 'Delivery', value: 'Automated email with course survey link' },
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Automation Setup Failed',
        message: err instanceof ApiError ? err.message : 'Unable to save progress automation rule.',
      });
    } finally {
      setCreatingRule(false);
    }
  };

  const handleDispatchCourseFeedback = async () => {
    const course = courses.find((c) => c.id === selectedCourseId);
    if (!course || !activeSurvey) return;
    const publicUrl = `${window.location.origin}/f/${activeSurvey.slug}`;

    const ok = await modal.confirm({
      tone: 'primary',
      badge: 'Learner Feedback Dispatch',
      title: 'Send Course Survey & Progress Check-In?',
      message: 'This will email the selected learner group with their course feedback survey link.',
      confirmLabel: 'Send Now',
      details: [
        { label: 'Course', value: course.title },
        { label: 'Survey', value: activeSurvey.title },
        { label: 'Audience', value: autoAudience === 'AT_RISK_LEARNERS' ? 'At-Risk Learners' : 'All Active Learners' },
      ],
    });
    if (!ok) return;

    setSendingFeedback(true);
    try {
      const campaign = await backendApi.marketing.createCampaign({
        title: `Course Feedback: ${course.title}`,
        subject: `Share your feedback on ${course.title}`,
        bodyHtml: `<p>Hi {{name}},</p><p>We’d love your feedback on <strong>${course.title}</strong> as you progress through the modules.</p><p><a href="${publicUrl}">Complete the 2-minute Course Survey</a></p>`,
        audienceType: autoAudience,
      });
      const sent = await backendApi.marketing.sendCampaign(campaign.id);
      void modal.response({
        tone: 'success',
        badge: 'Dispatched',
        title: 'Feedback Survey Sent to Learners',
        message: `Your course survey email has been queued for ${sent.sentCount} / ${sent.totalRecipients} learner(s).`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Dispatch Failed',
        message: err instanceof ApiError ? err.message : 'Unable to send survey email.',
      });
    } finally {
      setSendingFeedback(false);
    }
  };

  const handleDecideResponse = async (
    sub: FormSubmissionItem,
    status: 'APPROVED' | 'REJECTED',
  ) => {
    try {
      await backendApi.forms.decideSubmission(sub.id, status);
      void queryClient.invalidateQueries({ queryKey: ['forms', 'submissions', activeSurvey?.id] });
      toast(status === 'APPROVED' ? 'Marked as reviewed' : 'Response dismissed');
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Update Failed',
        message: err instanceof ApiError ? err.message : 'Could not update response.',
      });
    }
  };

  if (viewMode === 'automation') {
    const selectedCourse = courses.find((c) => c.id === selectedCourseId) ?? null;
    return (
      <div className="space-y-6">
        <PageHeader
          title="Course Survey & Progress Automation"
          description="Monitor learner progress by course, auto-generate curriculum-aligned surveys, and automate feedback delivery."
          actions={
            <Button variant="secondary" icon={ArrowLeft} onClick={() => setViewMode('list')}>
              Back to Surveys
            </Button>
          }
        />

        <Card className="p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <Select
              label="Select Course to Monitor & Sync"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              options={
                courses.length > 0
                  ? courses.map((c) => ({ value: c.id, label: `${c.title} (${c.status})` }))
                  : [{ value: '', label: 'No courses available' }]
              }
            />
            <Button
              icon={Sparkles}
              loading={generatingCourseSurvey}
              disabled={!selectedCourseId}
              onClick={() => void handleAutoGenerateCourseSurvey()}
            >
              Auto-Generate Course Survey
            </Button>
          </div>
        </Card>

        {selectedCourse && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="text-caption text-fg-secondary">Enrolled Learners</div>
              <p className="mt-2 text-kpi tabular text-fg">{courseAnalytics?.totalEnrollments ?? 0}</p>
              <p className="mt-0.5 text-caption text-fg-secondary">
                {courseAnalytics?.activeLast7Days ?? 0} active last 7 days
              </p>
            </Card>
            <Card className="p-4">
              <div className="text-caption text-fg-secondary">Average Progress</div>
              <p className="mt-2 text-kpi tabular text-fg">{courseAnalytics?.averageProgressPct ?? 0}%</p>
              <div className="mt-2">
                <ProgressBar value={courseAnalytics?.averageProgressPct ?? 0} />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-caption text-fg-secondary">Completion Rate</div>
              <p className="mt-2 text-kpi tabular text-fg">{courseAnalytics?.completionRatePct ?? 0}%</p>
              <p className="mt-0.5 text-caption text-fg-secondary">
                {courseAnalytics?.completedCount ?? 0} completed
              </p>
            </Card>
            <Card className="p-4">
              <div className="text-caption text-fg-secondary">Active Automation Rules</div>
              <p className="mt-2 text-kpi tabular text-fg">
                {courseRules.filter((r) => r.isActive).length}
              </p>
              <p className="mt-0.5 text-caption text-fg-secondary">{courseRules.length} total rules</p>
            </Card>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Bot size={18} className="text-fg-brand" aria-hidden />
              <h2 className="text-title-lg text-fg">Progress Milestone Triggers</h2>
            </div>
            <p className="text-body-sm text-fg-secondary">
              Automatically send a course feedback survey &amp; progress check-in when learners reach a milestone.
            </p>
            <Select
              label="Milestone Trigger"
              value={autoTrigger}
              onChange={(e) => setAutoTrigger(e.target.value)}
              options={[
                { value: 'course.completed', label: 'When Learner Completes Course (100%)' },
                { value: 'enrollment.progress_50', label: 'When Learner Reaches 50% Progress' },
                { value: 'module.completed', label: 'After Each Module Completion' },
                { value: 'engagement.at_risk', label: 'When Learner Becomes Inactive / At-Risk' },
              ]}
            />
            <Button
              icon={Bot}
              loading={creatingRule}
              disabled={!selectedCourseId}
              onClick={() => void handleActivateProgressAutomation()}
            >
              Activate Progress Automation
            </Button>

            {courseRules.length > 0 && (
              <div className="divide-y divide-line border-t border-line pt-3">
                {courseRules.map((rule) => {
                  const tMeta = getTriggerMeta(rule.trigger);
                  const aMeta = getActionMeta(rule.actionType);
                  const isInactivity = tMeta.category === 'INACTIVITY_RETENTION';
                  return (
                    <div key={rule.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-body-sm font-medium text-fg">{tMeta.label}</span>
                          <Badge tone={isInactivity ? 'highlight' : 'brand'}>
                            {isInactivity ? 'Inactivity' : 'Course Progress'}
                          </Badge>
                        </div>
                        <div className="text-caption text-fg-secondary">{aMeta.label}</div>
                      </div>
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={async () => {
                          await backendApi.automation.toggleRule(rule.id, !rule.isActive);
                          const updated = await backendApi.automation.listRules(selectedCourseId).catch(() => []);
                          setCourseRules(updated);
                          toast(rule.isActive ? 'Automation paused' : 'Automation enabled');
                        }}
                      >
                        {rule.isActive ? 'Disable' : 'Enable'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Send size={18} className="text-fg-success" aria-hidden />
              <h2 className="text-title-lg text-fg">Send Course Feedback Now</h2>
            </div>
            <p className="text-body-sm text-fg-secondary">
              Immediately email learners in this course with the active feedback survey link.
            </p>
            <Select
              label="Target Learner Group"
              value={autoAudience}
              onChange={(e) => setAutoAudience(e.target.value as 'ALL_STUDENTS' | 'AT_RISK_LEARNERS')}
              options={[
                { value: 'ALL_STUDENTS', label: 'All Enrolled Learners' },
                { value: 'AT_RISK_LEARNERS', label: 'Inactive / At-Risk Learners' },
              ]}
            />
            {activeSurvey ? (
              <div className="rounded-lg border border-line bg-surface p-3 text-caption text-fg-secondary">
                Attached Survey: <strong className="text-fg">{activeSurvey.title}</strong>
              </div>
            ) : (
              <div className="rounded-lg border border-line bg-surface p-3 text-caption text-fg-secondary">
                Click <strong>Auto-Generate Course Survey</strong> above first to attach a course survey.
              </div>
            )}
            <Button
              icon={Send}
              loading={sendingFeedback}
              disabled={!selectedCourseId || !activeSurvey}
              onClick={() => void handleDispatchCourseFeedback()}
            >
              Send Survey to Learners
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  if (viewMode === 'builder') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Survey Builder"
          description="Pick a template or drop a document, arrange your questions with drag and drop, and preview live."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setViewMode('list')}>
                Back to Surveys
              </Button>
              <Button
                type="submit"
                form="survey-builder-form"
                icon={Plus}
                loading={createMutation.isPending}
              >
                Publish &amp; Get Link
              </Button>
            </div>
          }
        />

        <form
          id="survey-builder-form"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (title.trim()) createMutation.mutate();
          }}
          className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]"
        >
          <div className="min-w-0 space-y-6">
            <Card className="space-y-5 p-5 sm:p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-title-lg text-fg">1. Choose a Starting Template</h2>
                  <span className="text-caption text-fg-secondary">Click any template to load its questions</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SURVEY_TEMPLATES.map((tpl) => {
                    const active = selectedTemplateId === tpl.id;
                    const Icon = tpl.icon;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className={`relative flex items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                          active
                            ? 'border-brand bg-brand-subtle/50 shadow-sm ring-1 ring-[var(--color-border-focus)]'
                            : 'border-line bg-surface hover:border-line-strong hover:bg-surface-hover'
                        }`}
                      >
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tpl.iconTone}`}>
                          <Icon size={18} aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1 pr-5">
                          <div className="text-body-md font-semibold text-fg">{tpl.label}</div>
                          <div className="mt-0.5 text-caption text-fg-secondary">{tpl.tagline}</div>
                          <div className="mt-2 inline-flex items-center rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-fg-secondary border border-line">
                            {tpl.fields.length} {tpl.fields.length === 1 ? 'question' : 'questions'}
                          </div>
                        </div>
                        {active && (
                          <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-fg-onbrand">
                            <Check size={12} strokeWidth={3} aria-hidden />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  label="Survey Title"
                  placeholder="e.g. Course Feedback Survey"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <TextInput
                  label="Welcome Subtitle"
                  placeholder="Takes less than 2 minutes"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </Card>

            <Card className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-title-lg text-fg">2. Questions ({fields.length})</h2>
                  <p className="text-caption text-fg-secondary">
                    Drag cards to reorder, edit text inline, or add new questions below.
                  </p>
                </div>
                <Badge tone="neutral">Name &amp; Email included</Badge>
              </div>

              <div className="space-y-3">
                {fields.map((f, idx) => {
                  const isDragOver = dragOverFieldId === f.id && draggedFieldId !== f.id;
                  return (
                    <div
                      key={f.id}
                      draggable
                      onDragStart={() => setDraggedFieldId(f.id)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverFieldId(f.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverFieldId === f.id) setDragOverFieldId(null);
                      }}
                      onDrop={() => handleDropField(f.id)}
                      onDragEnd={() => {
                        setDraggedFieldId(null);
                        setDragOverFieldId(null);
                      }}
                      className={`rounded-xl border bg-surface p-4 transition ${
                        isDragOver
                          ? 'border-brand ring-2 ring-[var(--color-border-focus)]'
                          : 'border-line'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <GripVertical
                          size={17}
                          className="mt-1.5 shrink-0 cursor-grab text-icon-secondary"
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1 space-y-2">
                          <input
                            type="text"
                            value={f.label}
                            onChange={(e) =>
                              setFields((prev) =>
                                prev.map((item) =>
                                  item.id === f.id ? { ...item, label: e.target.value } : item,
                                ),
                              )
                            }
                            aria-label={`Question ${idx + 1}`}
                            className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-body-md font-semibold text-fg outline-none transition hover:border-line focus:border-line-focus focus:bg-canvas"
                          />
                          <div className="flex flex-wrap items-center gap-3 px-2 text-caption text-fg-secondary">
                            <Badge tone="neutral">{friendlyTypeLabel(f)}</Badge>
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={Boolean(f.required)}
                                onChange={(e) =>
                                  setFields((prev) =>
                                    prev.map((item) =>
                                      item.id === f.id ? { ...item, required: e.target.checked } : item,
                                    ),
                                  )
                                }
                              />
                              Required
                            </label>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            size="small"
                            variant="ghost"
                            icon={ArrowUp}
                            disabled={idx === 0}
                            aria-label="Move up"
                            onClick={() => moveField(idx, -1)}
                          />
                          <Button
                            type="button"
                            size="small"
                            variant="ghost"
                            icon={ArrowDown}
                            disabled={idx === fields.length - 1}
                            aria-label="Move down"
                            onClick={() => moveField(idx, 1)}
                          />
                          <Button
                            type="button"
                            size="small"
                            variant="ghost"
                            icon={Trash2}
                            aria-label="Remove question"
                            onClick={() => setFields((prev) => prev.filter((item) => item.id !== f.id))}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3 rounded-xl border border-dashed border-line-strong bg-surface/60 p-4">
                <div className="text-body-sm font-semibold text-fg">Add Another Question</div>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <TextInput
                      ref={newQuestionInputRef}
                      label=""
                      placeholder="Type your question here..."
                      value={newLabel}
                      error={newLabelError}
                      onChange={(e) => {
                        setNewLabel(e.target.value);
                        if (newLabelError) setNewLabelError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addQuestion();
                        }
                      }}
                    />
                  </div>
                  <Select
                    wrapperClassName="w-full sm:w-48"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as FriendlyQuestionType)}
                    options={[
                      { value: 'rating', label: '1–5 Star Rating' },
                      { value: 'choice', label: 'Multiple Choice' },
                      { value: 'long_text', label: 'Written Answer' },
                      { value: 'short_text', label: 'Short Answer' },
                      { value: 'yes_no', label: 'Yes / No' },
                    ]}
                  />
                  <Button type="button" variant="secondary" icon={Plus} onClick={addQuestion}>
                    Add Question
                  </Button>
                </div>
                {newType === 'choice' && (
                  <TextInput
                    label="Answer Choices (comma-separated)"
                    placeholder="Excellent, Good, Fair"
                    value={newChoices}
                    onChange={(e) => setNewChoices(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addQuestion();
                      }
                    }}
                  />
                )}
              </div>
            </Card>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDocDropActive(true);
              }}
              onDragLeave={() => setDocDropActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDocDropActive(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleImportDocument(f);
              }}
              className={`block cursor-pointer rounded-xl border border-dashed p-4 text-center transition ${
                docDropActive
                  ? 'border-brand bg-brand-subtle/60'
                  : 'border-line-strong bg-surface/60 hover:bg-surface'
              }`}
            >
              <FileUp size={20} className="mx-auto mb-1.5 text-fg-brand" aria-hidden />
              <p className="text-body-sm font-semibold text-fg">
                {parsingDoc ? 'Reading Document…' : 'Drop or click to import a document'}
              </p>
              <p className="text-caption text-fg-secondary">Supports .txt, .md, .csv, .json</p>
              <input
                type="file"
                accept=".txt,.md,.csv,.json"
                className="hidden"
                disabled={parsingDoc}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  void handleImportDocument(f);
                  e.target.value = '';
                }}
              />
            </label>

            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <Badge tone="brand">Live Preview</Badge>
                <span className="text-caption text-fg-tertiary">Respondent View</span>
              </div>
              <div className="space-y-3.5">
                <div>
                  <h3 className="text-title-lg font-semibold text-fg">{title || 'Untitled Survey'}</h3>
                  {description && <p className="mt-1 text-body-sm text-fg-secondary">{description}</p>}
                </div>
                <div className="space-y-3">
                  {fields.map((f, idx) => (
                    <div key={f.id} className="space-y-1.5">
                      <div className="text-body-sm font-medium text-fg">
                        {idx + 1}. {f.label}
                        {f.required ? ' *' : ''}
                      </div>
                      {friendlyTypeLabel(f) === '1–5 Rating' ? (
                        <div className="grid grid-cols-5 gap-1.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <div
                              key={n}
                              className="flex items-center justify-center gap-1 rounded-lg border border-line bg-surface py-1.5 text-caption text-fg-secondary"
                            >
                              <Star size={11} aria-hidden />
                              {n}
                            </div>
                          ))}
                        </div>
                      ) : friendlyTypeLabel(f) === 'Multiple Choice' && f.options ? (
                        <div className="flex flex-wrap gap-1.5">
                          {f.options.map((opt) => (
                            <span
                              key={opt}
                              className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-caption text-fg-secondary"
                            >
                              {opt}
                            </span>
                          ))}
                        </div>
                      ) : friendlyTypeLabel(f) === 'Yes / No' ? (
                        <div className="inline-flex items-center gap-2 text-caption text-fg-secondary">
                          <span className="h-4 w-4 rounded border border-line bg-surface" />
                          Yes, I confirm
                        </div>
                      ) : (
                        <div className="h-9 rounded-lg border border-line bg-surface px-3 py-2 text-caption text-fg-tertiary">
                          Respondent answer…
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </aside>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Surveys"
        description="Create clean feedback surveys in seconds, share a link with learners, and view live response breakdowns."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas px-3.5 text-label-md text-fg shadow-sm transition hover:bg-surface">
              <FileUp size={15} aria-hidden />
              <span>{parsingDoc ? 'Reading File…' : 'Import Document'}</span>
              <input
                type="file"
                accept=".txt,.md,.csv,.json"
                className="hidden"
                disabled={parsingDoc}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  void handleImportDocument(f);
                  e.target.value = '';
                }}
              />
            </label>
            <Button
              variant="secondary"
              icon={Bot}
              onClick={() => setViewMode('automation')}
            >
              Course Automation
            </Button>
            <Button
              icon={Plus}
              onClick={() => {
                applyTemplate(SURVEY_TEMPLATES[0]);
                setViewMode('builder');
              }}
            >
              New Survey
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Total Surveys</span>
            <MessageSquareQuote size={16} className="text-fg-brand" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{surveys.length}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">{publishedCount} live</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Total Responses</span>
            <Users size={16} className="text-accent-blue" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{totalResponses}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">Across all surveys</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Selected Survey</span>
            <BarChart3 size={16} className="text-fg-success" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{submissions.length}</p>
          <p className="mt-0.5 truncate text-caption text-fg-secondary">
            {activeSurvey ? activeSurvey.title : 'Select a survey below'}
          </p>
        </Card>
      </div>

      {surveys.length === 0 && !isFetching ? (
        <Card className="p-10">
          <EmptyState
            icon={MessageSquareQuote}
            title="No surveys created yet"
            description="Click New Survey to start from a ready-made template or import questions from a document."
            action={
              <Button
                icon={Plus}
                onClick={() => {
                  applyTemplate(SURVEY_TEMPLATES[0]);
                  setViewMode('builder');
                }}
              >
                Create Your First Survey
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {surveys.map((survey) => {
            const publicUrl = `${window.location.origin}/f/${survey.slug}`;
            const isSelected = activeSurvey?.id === survey.id;
            return (
              <Card
                key={survey.id}
                className={`flex flex-col justify-between gap-4 p-5 transition ${
                  isSelected ? 'ring-2 ring-[var(--color-border-focus)]' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-title-lg font-semibold text-fg">{survey.title}</h3>
                    <Badge tone={survey.isPublished ? 'success' : 'neutral'} dot>
                      {survey.isPublished ? 'Live' : 'Draft'}
                    </Badge>
                  </div>
                  {survey.description && (
                    <p className="line-clamp-2 text-body-sm text-fg-secondary">{survey.description}</p>
                  )}
                  <div className="flex items-center gap-3 pt-1 text-caption text-fg-secondary">
                    <span>{survey.fieldsJson.length} questions</span>
                    <span>·</span>
                    <span className="font-medium text-fg">{survey._count?.submissions ?? 0} responses</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  <Button
                    size="small"
                    variant={isSelected ? 'primary' : 'secondary'}
                    onClick={() => setSelectedSurveyId(survey.id)}
                  >
                    Responses
                  </Button>
                  <Button
                    size="small"
                    variant="secondary"
                    icon={Copy}
                    onClick={() => {
                      void navigator.clipboard.writeText(publicUrl);
                      toast('Survey link copied');
                    }}
                  >
                    Share Link
                  </Button>
                  <Button
                    size="small"
                    variant="ghost"
                    icon={ExternalLink}
                    aria-label="Open survey"
                    onClick={() => window.open(publicUrl, '_blank', 'noopener,noreferrer')}
                  />
                  <Button
                    size="small"
                    variant="ghost"
                    onClick={() => void handleTogglePublish(survey)}
                  >
                    {survey.isPublished ? 'Pause' : 'Go Live'}
                  </Button>
                  <Button
                    size="small"
                    variant="ghost"
                    icon={Trash2}
                    aria-label="Delete survey"
                    onClick={() => void handleDeleteSurvey(survey)}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {activeSurvey && (
        <div className="space-y-6">
          {questionBreakdown.length > 0 && (
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-title-lg text-fg">Response Summary · {activeSurvey.title}</h2>
                <Badge tone="brand">{submissions.length} responses</Badge>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {questionBreakdown.map((qb) => (
                  <div key={qb.id} className="space-y-2 rounded-lg border border-line bg-surface p-3.5">
                    <div className="text-body-sm font-semibold text-fg">{qb.label}</div>
                    {qb.entries.map(([option, count]) => {
                      const pct = Math.round((count / Math.max(1, submissions.length)) * 100);
                      return (
                        <div key={option} className="space-y-1">
                          <div className="flex justify-between text-caption text-fg-secondary">
                            <span className="truncate">{option}</span>
                            <span className="tabular font-medium text-fg">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <ProgressBar value={pct} />
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-title-lg text-fg">Individual Responses</h2>
                <p className="text-caption text-fg-secondary">
                  View each respondent’s answers or export to a spreadsheet.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg border border-line bg-surface p-0.5">
                  {(['ALL', 'SUBMITTED', 'APPROVED', 'REJECTED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-md px-2.5 py-1 text-caption font-medium transition ${
                        statusFilter === st ? 'bg-canvas text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'
                      }`}
                    >
                      {st === 'ALL' ? 'All' : st === 'APPROVED' ? 'Reviewed' : st === 'REJECTED' ? 'Dismissed' : 'New'}
                    </button>
                  ))}
                </div>
                {filteredSubmissions.length > 0 && (
                  <Button
                    size="small"
                    variant="secondary"
                    icon={Download}
                    onClick={() =>
                      exportCsv(
                        `survey-responses-${activeSurvey.slug}.csv`,
                        [
                          { header: 'Name', value: (s) => s.submitterName },
                          { header: 'Email', value: (s) => s.submitterEmail },
                          { header: 'Status', value: (s) => s.status },
                          { header: 'Submitted At', value: (s) => s.submittedAt },
                          { header: 'Responses', value: (s) => JSON.stringify(s.answersJson) },
                        ],
                        filteredSubmissions,
                      )
                    }
                  >
                    Export CSV
                  </Button>
                )}
              </div>
            </div>

            {filteredSubmissions.length === 0 && !isFetchingSubmissions ? (
              <EmptyState
                icon={Users}
                title="No responses yet"
                description="Share the survey link with learners to start receiving feedback."
              />
            ) : (
              <div className="divide-y divide-line">
                {filteredSubmissions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-medium text-fg">
                        <span>{s.submitterName}</span>
                        <Badge
                          tone={
                            s.status === 'APPROVED'
                              ? 'success'
                              : s.status === 'REJECTED'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          {s.status === 'APPROVED' ? 'Reviewed' : s.status === 'REJECTED' ? 'Dismissed' : 'New'}
                        </Badge>
                      </div>
                      <p className="text-caption text-fg-secondary">
                        {s.submitterEmail} · {new Date(s.submittedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="small"
                        variant="secondary"
                        icon={Eye}
                        onClick={() =>
                          void modal.inspect({
                            title: s.submitterName,
                            subtitle: `${s.submitterEmail} · ${new Date(s.submittedAt).toLocaleString()}`,
                            badge: {
                              label: s.status === 'APPROVED' ? 'Reviewed' : s.status === 'REJECTED' ? 'Dismissed' : 'New',
                              tone:
                                s.status === 'APPROVED'
                                  ? 'success'
                                  : s.status === 'REJECTED'
                                    ? 'danger'
                                    : 'neutral',
                            },
                            details: Object.entries(s.answersJson ?? {}).map(([k, v]) => ({
                              label: k.replace(/_/g, ' '),
                              value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? '—'),
                            })),
                          })
                        }
                      >
                        View Answers
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        icon={Check}
                        onClick={() => void handleDecideResponse(s, 'APPROVED')}
                      >
                        Mark Reviewed
                      </Button>
                      <Button
                        size="small"
                        variant="ghost"
                        icon={X}
                        aria-label="Dismiss response"
                        onClick={() => void handleDecideResponse(s, 'REJECTED')}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
