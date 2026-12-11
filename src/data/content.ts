import { COURSES, type Activity, type Course, type GradingCriterion, type LessonVideo, type Module, type QuizQuestion, type SubmissionFormat } from './courses';

/** Locating activities inside the Course → Module → Activity hierarchy (PRD §7.1). */
export type ActivityRef = { course: Course; module: Module; moduleIndex: number; activity: Activity; index: number; label: string };

/** Activities students can see. Unpublished activities (PRD §6.3) are skipped unless includeHidden. */
export function flatActivities(course: Course, includeHidden = false): ActivityRef[] {
  const out: ActivityRef[] = [];
  let i = 0;
  course.modules.forEach((module, mi) => module.activities.forEach((activity, ai) => {
    if (!includeHidden && activity.published === false) return;
    out.push({ course, module, moduleIndex: mi, activity, index: i++, label: `${mi + 1}.${ai + 1}` });
  }));
  return out;
}

/** Pure selector: finds any activity in a given course list, including unpublished ones. */
export function findActivityInCourses(courses: readonly Course[], activityId: string): ActivityRef | undefined {
  for (const c of courses) {
    const visible = flatActivities(c).find((r) => r.activity.id === activityId);
    if (visible) return visible;
    const hidden = flatActivities(c, true).find((r) => r.activity.id === activityId);
    if (hidden) return hidden;
  }
  return undefined;
}

/** Finds any activity, including unpublished ones (admin review of older submissions). */
export function findActivity(activityId: string): ActivityRef | undefined {
  return findActivityInCourses(COURSES, activityId);
}

/* ------------------------------------------------------------------ */
/** One recorded lesson inside an activity. The first (“main”) is the activity's own lesson. */
export type LessonPart = { id: string; title: string; mins: number; video?: LessonVideo; description: string; index: number };
export const MAIN_LESSON = 'main';
/** Progress key for a lesson part (the main lesson keeps the activity id, so older progress still counts). */
export const lessonKey = (activityId: string, partId = MAIN_LESSON) => (partId === MAIN_LESSON ? activityId : `${activityId}~${partId}`);
export function getLessons(a: Activity): LessonPart[] {
  const main: LessonPart = { id: MAIN_LESSON, title: a.lessonTitle, mins: a.lessonMins, video: a.video, description: a.lessonDescription?.trim() || LESSON_DESCRIPTION(a), index: 0 };
  const extra = (a.extraLessons || []).filter((x) => x.published !== false)
    .map((x, i) => ({ id: x.id, title: x.title, mins: x.mins, video: x.video, description: x.description?.trim() || `Part ${i + 2} of the recorded lessons for “${a.title}”.`, index: i + 1 }));
  return [main, ...extra];
}
export const lessonMinutes = (a: Activity) => getLessons(a).reduce((n, l) => n + l.mins, 0);

/* ------------------------------------------------------------------ */
/** Task brief shown BEFORE the lesson (PRD §5.2 step 2). */
export type TaskContent = {
  description: string;
  objective: string;
  instructions: string[];
  deliverable: string;
  requirements: string[];
  formats: SubmissionFormat[];
  maxScore: number;
  criteria: GradingCriterion[];
  passScore: number | null;
};

const OVERRIDES: Record<string, Partial<TaskContent>> = {
  'Audit an app you use every day': {
    description: 'Pick an app you open every day and evaluate how well its main screen guides you. You’ll use the fundamentals from the lesson to explain what works and what doesn’t.',
    objective: 'Recognise hierarchy, consistency and feedback in a real interface.',
    instructions: ['Choose one app and take 3 screenshots of its main flow.', 'Annotate each screenshot with at least two observations on hierarchy, spacing or feedback.', 'Suggest one improvement per screen and explain why.'],
    deliverable: 'A PDF or image set with annotated screenshots and a short summary (150–300 words).',
  },
  'Sketch three layout ideas for a landing page': {
    description: 'A fintech startup needs a landing page for its savings app. Explore three distinct layout directions before committing to one.',
    objective: 'Use layout and visual hierarchy to communicate one primary action.',
    instructions: ['Read the client brief in the resources.', 'Sketch three different layouts (paper or digital).', 'Circle the primary call-to-action in each and explain your hierarchy choices.', 'Pick your strongest layout and say why.'],
    deliverable: 'Photos or exports of three sketches plus a short rationale.',
  },
  'Interview two potential users': {
    description: 'Talk to two people who might use the savings app. Learn how they currently save and what frustrates them.',
    objective: 'Plan and run unbiased user interviews and capture insights.',
    instructions: ['Write a 6–8 question interview guide using open questions.', 'Interview two people for 15–20 minutes each.', 'Summarise the top three insights and a quote that supports each.'],
    deliverable: 'Interview guide + insight summary as a PDF, or a link to a doc.',
  },
  'Wireframe a landing page': {
    description: 'Turn your research insights and chosen layout into a low-fidelity wireframe for the savings app landing page — desktop and mobile.',
    objective: 'Translate research insights into a clear, low-fidelity page structure.',
    instructions: ['Review your interview insights and chosen sketch.', 'Watch the lesson on low-fidelity wireframing.', 'Wireframe the landing page for desktop (1440px) and mobile (375px) in Figma.', 'Label each section with the user need it answers.', 'Share a public Figma link and export a PDF.'],
    deliverable: 'A Figma link and a PDF export showing desktop and mobile wireframes with annotations.',
    requirements: ['Both breakpoints included', 'Every section annotated with its purpose', 'Greyscale only — no visual styling yet', 'Figma link set to “Anyone with the link can view”'],
  },
};

/** True when the task has a written brief (Admin-authored or a built-in example), not the generic template. */
export const hasAuthoredBrief = (a: Activity) => !!a.brief || a.title in OVERRIDES;

export function getTaskContent(ref: ActivityRef): TaskContent {
  const { activity, course } = ref;
  const base: TaskContent = {
    description: `Apply what you learn in “${activity.lessonTitle}” to a realistic ${course.category.toLowerCase()} scenario and produce work an instructor can review.`,
    objective: `Use ${activity.lessonTitle.toLowerCase()} to ${activity.title.charAt(0).toLowerCase() + activity.title.slice(1)}.`,
    instructions: ['Read this brief and the submission requirements first.', `Watch the recorded lesson “${activity.lessonTitle}”.`, 'Complete the practical work described above.', 'Submit your work using one or more of the accepted formats.'],
    deliverable: 'Your completed work, plus a short note explaining your approach.',
    requirements: ['Follow the instructions in order', 'Explain your reasoning in a short note', 'Make sure links are publicly viewable'],
    formats: ['text', 'pdf', 'image', 'zip', 'link'],
    maxScore: 20,
    criteria: [],
    passScore: null,
  };
  // Admin-authored values (course builder) win over the built-in defaults.
  const authored: Partial<TaskContent> = {
    ...(activity.brief ?? {}),
    ...(activity.formats?.length ? { formats: activity.formats } : {}),
    ...(activity.maxScore ? { maxScore: activity.maxScore } : {}),
    ...(activity.criteria ? { criteria: activity.criteria } : {}),
    ...(activity.passScore !== undefined ? { passScore: activity.passScore } : {}),
  };
  return { ...base, ...OVERRIDES[activity.title], ...authored };
}

export const FORMAT_LABEL: Record<TaskContent['formats'][number], string> = {
  text: 'Text response', pdf: 'PDF', image: 'Images (PNG/JPG)', zip: 'ZIP', link: 'Project link',
};
export const ACCEPTED_EXT = ['.pdf', '.png', '.jpg', '.jpeg', '.zip'];
export const MAX_FILE_MB = 50;

/* ------------------------------------------------------------------ */
/** Lesson resources — admin-uploaded when set, otherwise demo files. */
export function getLessonResources(activity: Activity): { name: string; size?: string; url?: string }[] {
  if (activity.resources) return activity.resources.map((r) => ({ name: r.name, url: r.url, size: r.sizeBytes ? (r.sizeBytes > 1e6 ? `${(r.sizeBytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(r.sizeBytes / 1e3))} KB`) : undefined }));
  return [
    { name: `${activity.lessonTitle} — slides.pdf`, size: '2.4 MB' },
    { name: `${activity.title} — brief & checklist.pdf`, size: '480 KB' },
    ...(activity.kind === 'task' ? [{ name: 'Starter files.zip', size: '6.1 MB' }] : []),
  ];
}

export const LESSON_DESCRIPTION = (a: Activity) =>
  `This recorded class covers everything you need for “${a.title}”. Keep the task open in another tab or use “Return to task” at any time — your place in the video is saved.`;

/* ------------------------------------------------------------------ */
/** Assessments — auto-graded quizzes (MVP choice for PRD open decision #1). */
export type { QuizQuestion };
const QUIZZES: Record<string, QuizQuestion[]> = {
  'Research checkpoint quiz': [
    { q: 'Which question is least likely to bias an interviewee?', options: ['Would you use a savings app like ours?', 'Tell me about the last time you tried to save money.', 'Don’t you hate bank fees?'], answer: 1 },
    { q: 'How many users do you need to find most usability issues in a first round?', options: ['About 5', 'At least 50', 'Only 1'], answer: 0 },
    { q: 'An insight should be…', options: ['A direct quote', 'A pattern backed by evidence', 'Your personal opinion'], answer: 1 },
  ],
  'SQL checkpoint': [
    { q: 'Which JOIN keeps every row from the left table?', options: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN'], answer: 1 },
    { q: 'Which clause filters aggregated results?', options: ['WHERE', 'GROUP BY', 'HAVING'], answer: 2 },
    { q: 'COUNT(DISTINCT customer_id) returns…', options: ['Total rows', 'Unique customers', 'Null values'], answer: 1 },
  ],
};
export const getQuiz = (a: Activity): QuizQuestion[] => (a.quiz?.length ? a.quiz : QUIZZES[a.title] || QUIZZES['Research checkpoint quiz']);
export const QUIZ_PASS = 0.67;
/** Correct answers needed to pass (admin-set, else 67%). */
export const getQuizPassCount = (a: Activity) => Math.min(getQuiz(a).length, a.quizPass ?? Math.ceil(QUIZ_PASS * getQuiz(a).length));
/** Default quiz for a new assessment (used to prefill the editor). */
export const defaultQuizFor = (a: Activity) => getQuiz(a);
