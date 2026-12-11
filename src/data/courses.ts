import type { Accent } from '@/components/ui/Display';

/**
 * Mock catalogue. No backend — this mirrors the PRD §10 entities (Courses → Modules → Learning Activities)
 * closely enough that a real API can replace it later without UI changes.
 */
export type Level = 'Beginner' | 'Intermediate' | 'Advanced';
export type ActivityKind = 'task' | 'lesson' | 'assessment';

export type Activity = {
  id: string;
  title: string;
  kind: ActivityKind; // task = practical task + recorded lesson (task-first); lesson = intro lesson only; assessment = quiz
  lessonTitle: string;
  lessonMins: number;
  live?: boolean;
  /** Recorded lesson source (PRD §6.3: upload a video or link an approved video host). */
  video?: LessonVideo;
  /* ---- Admin-authored task content (PRD §6.5, §7.2). Undefined = built-in default. ---- */
  brief?: TaskBrief;
  formats?: SubmissionFormat[];
  maxScore?: number;
  /** Minimum score to approve; null/undefined = no passing score. */
  passScore?: number | null;
  criteria?: GradingCriterion[];
  resources?: LearningResource[];
  /** Deadline: undefined = course default spacing; number = days after enrolment; null = no deadline. */
  deadlineDays?: number | null;
  /** Assessment questions (auto-graded) and how many correct answers are needed to pass. */
  quiz?: QuizQuestion[];
  quizPass?: number;
  /* ---- Lesson authoring (PRD §6.3, §7.2) ---- */
  /** Description shown under the main recorded lesson. Undefined = generated text. */
  lessonDescription?: string;
  /** false = hidden from students (unpublished). Undefined/true = published. */
  published?: boolean;
  /** Further recorded lessons for the same activity (“one or more recorded lessons”). */
  extraLessons?: ExtraLesson[];
  /* ---- Task-based product & integrated tools architecture ---- */
  /** Concrete deliverable shipped by the student (e.g. "Interactive Wireframe Prototype"). */
  portfolioArtifact?: string;
  /** Capability statement ("I can...") unlocked by completing this task. */
  outcomeClaim?: string;
  /** IDs of course tools used to complete this task. */
  toolIds?: string[];
  /** Optional starter repository, Figma template, or sandbox URL. */
  starterUrl?: string;
};
export type ToolCategory = 'design' | 'code' | 'data' | 'security' | 'product' | 'collaboration';
export type CourseTool = {
  id: string;
  name: string;
  category: ToolCategory;
  purpose: string;
  launchUrl?: string;
};
export type ExtraLesson = { id: string; title: string; mins: number; video?: LessonVideo; description?: string; published?: boolean };
export type TaskBrief = { description: string; objective: string; instructions: string[]; deliverable: string; requirements: string[] };
export type SubmissionFormat = 'text' | 'pdf' | 'image' | 'zip' | 'link';
export type GradingCriterion = { label: string; points: number };
export type LearningResource = { id: string; name: string; sizeBytes?: number; url?: string };
export type QuizQuestion = { q: string; options: string[]; answer: number };
export type LessonVideo =
  | { source: 'upload'; fileName: string; sizeBytes: number; uploadedAt: string }
  | { source: 'link'; url: string; addedAt: string };
export type Module = { id: string; title: string; activities: Activity[] };

export type CourseAutomationRules = {
  welcomeKickoff: boolean;
  inactivityCheckIn: boolean;
  instantGradingAlert: boolean;
  autoCertificate: boolean;
};

export const DEFAULT_AUTOMATION_RULES: CourseAutomationRules = {
  welcomeKickoff: true,
  inactivityCheckIn: true,
  instantGradingAlert: true,
  autoCertificate: true,
};

export type Course = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: Category;
  level: Level;
  durationWeeks: number;
  hoursTotal: number;
  price: number; // NGN
  accent: Accent;
  icon: 'design' | 'product' | 'code' | 'data' | 'marketing' | 'career' | 'security' | 'nocode';
  skills: string[];
  outcomes: string[];
  liveClasses: number;
  instructor: string;
  rating: number;
  learners: number;
  modules: Module[];
  status: 'published' | 'draft' | 'archived';
  /** Integrated platform & sandbox tools available to students in this course. */
  tools?: CourseTool[];
  /** Automated student lifecycle rules for this course. */
  automation?: CourseAutomationRules;
};

export const TOOL_PRESETS: CourseTool[] = [
  { id: 'tool-figma', name: 'Figma', category: 'design', purpose: 'Wireframing, UI systems & interactive prototypes', launchUrl: 'https://www.figma.com' },
  { id: 'tool-figjam', name: 'FigJam', category: 'collaboration', purpose: 'User flows, synthesis boards & architecture diagrams', launchUrl: 'https://www.figma.com/figjam' },
  { id: 'tool-vscode', name: 'VS Code Web', category: 'code', purpose: 'Cloud code editor & live project workspace', launchUrl: 'https://vscode.dev' },
  { id: 'tool-github', name: 'GitHub Classroom', category: 'code', purpose: 'Starter repos, pull requests & portfolio hosting', launchUrl: 'https://github.com' },
  { id: 'tool-sql', name: 'PostgreSQL / SQL Lab', category: 'data', purpose: 'Interactive SQL queries & business datasets', launchUrl: 'https://sqliteonline.com' },
  { id: 'tool-sheets', name: 'Excel & Looker Studio', category: 'data', purpose: 'Financial modelling & executive dashboards', launchUrl: 'https://lookerstudio.google.com' },
  { id: 'tool-owasp', name: 'OWASP Lab Sandbox', category: 'security', purpose: 'Safe web vulnerability & penetration testing lab', launchUrl: 'https://owasp.org' },
  { id: 'tool-wireshark', name: 'Packet & Network Inspector', category: 'security', purpose: 'Traffic analysis & network topology mapping', launchUrl: 'https://www.wireshark.org' },
  { id: 'tool-notion', name: 'Notion PRD Workspace', category: 'product', purpose: 'Product specs, roadmaps & research docs', launchUrl: 'https://www.notion.so' },
  { id: 'tool-linear', name: 'Linear Sprint Board', category: 'product', purpose: 'Issue triage, sprint planning & delivery', launchUrl: 'https://linear.app' },
];

export function getDefaultToolsForCategory(category: Category): CourseTool[] {
  const map: Record<Category, string[]> = {
    Design: ['tool-figma', 'tool-figjam', 'tool-notion'],
    Engineering: ['tool-vscode', 'tool-github', 'tool-owasp', 'tool-wireshark'],
    Data: ['tool-sql', 'tool-sheets', 'tool-github'],
    Product: ['tool-notion', 'tool-linear', 'tool-figjam'],
    Marketing: ['tool-notion', 'tool-sheets', 'tool-figjam'],
    Career: ['tool-notion', 'tool-github'],
  };
  const ids = map[category] || ['tool-notion'];
  return TOOL_PRESETS.filter((t) => ids.includes(t.id));
}

export type Category = 'Design' | 'Product' | 'Engineering' | 'Data' | 'Marketing' | 'Career';
export const CATEGORIES: Category[] = ['Design', 'Product', 'Engineering', 'Data', 'Marketing', 'Career'];

let n = 0;
const act = (title: string, lessonTitle: string, lessonMins: number, kind: ActivityKind = 'task', live = false): Activity => ({
  id: `a${++n}`, title, lessonTitle, lessonMins, kind, live,
  // Seeded courses already have their recordings uploaded.
  video: { source: 'upload', fileName: `${lessonTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`, sizeBytes: lessonMins * 18_000_000, uploadedAt: '2025-06-01T09:00:00Z' },
});
const mod = (id: string, title: string, activities: Activity[]): Module => ({ id, title, activities });

export const COURSES: Course[] = [
  {
    id: 'c-uiux', slug: 'ui-ux-design-foundations', title: 'UI/UX Design Foundations',
    tagline: 'Design usable, beautiful interfaces from research to high-fidelity prototype.',
    description: 'A practical, task-first introduction to product design. Every module starts with a real design brief — you learn the theory only when you need it, then ship work that a reviewer grades.',
    category: 'Design', level: 'Beginner', durationWeeks: 8, hoursTotal: 32, price: 85000, accent: 'brand', icon: 'design',
    skills: ['User research', 'Wireframing', 'Visual hierarchy', 'Typography', 'Figma', 'Prototyping', 'Usability testing'],
    outcomes: ['Run and synthesise five user interviews', 'Turn insights into low-fidelity wireframes', 'Build a responsive design system in Figma', 'Prototype and test a complete user flow', 'Present a case study for your portfolio'],
    liveClasses: 6, instructor: 'Ifeoma Nwosu', rating: 4.9, learners: 1240, status: 'published',
    modules: [
      mod('m1', 'Introduction to UI Design', [
        act('Welcome & how task-first learning works', 'Course orientation', 12, 'lesson'),
        act('Audit an app you use every day', 'Design fundamentals', 42),
        act('Sketch three layout ideas for a landing page', 'Layout & visual hierarchy', 36, 'task', true),
      ]),
      mod('m2', 'Research & Wireframes', [
        act('Interview two potential users', 'Running user interviews', 38),
        { ...act('Wireframe a landing page', 'Low-fidelity wireframing', 45, 'task', true),
          extraLessons: [{ id: 'xl-wire-2', title: 'Annotating wireframes', mins: 14, video: { source: 'upload', fileName: 'annotating-wireframes.mp4', sizeBytes: 250_000_000, uploadedAt: '2025-06-01T09:00:00Z' }, description: 'How to label each section with the user need it answers, so reviewers can follow your thinking.' }] },
        act('Research checkpoint quiz', 'Research recap', 10, 'assessment'),
      ]),
      mod('m3', 'Visual Design', [
        act('Build a type scale and colour palette', 'Typography & colour', 50),
        act('Design a component library in Figma', 'Components & variants', 55, 'task', true),
      ]),
      mod('m4', 'Prototype & Test', [
        act('Prototype the sign-up flow', 'Interactive prototyping', 40),
        act('Run a usability test and report findings', 'Usability testing', 35),
        act('Final case study', 'Writing a design case study', 30, 'task', true),
      ]),
    ],
  },
  {
    id: 'c-pm', slug: 'product-management-essentials', title: 'Product Management Essentials',
    tagline: 'Learn to discover, prioritise and ship products customers love.',
    description: 'From problem framing to roadmaps and PRDs. Each task mirrors what product managers actually do in their first 90 days.',
    category: 'Product', level: 'Intermediate', durationWeeks: 6, hoursTotal: 24, price: 95000, accent: 'violet', icon: 'product',
    skills: ['Problem framing', 'Prioritisation', 'Roadmapping', 'Writing PRDs', 'Metrics', 'Stakeholder management'],
    outcomes: ['Write a clear problem statement', 'Prioritise a backlog using RICE', 'Produce a quarterly roadmap', 'Write a PRD engineers can build from'],
    liveClasses: 4, instructor: 'Chidi Okeke', rating: 4.8, learners: 860, status: 'published',
    modules: [
      mod('m1', 'Discovery', [act('Frame a real product problem', 'Problem framing', 35), act('Map a customer journey', 'Journey mapping', 30, 'task', true)]),
      mod('m2', 'Prioritise & Plan', [act('Prioritise a 20-item backlog', 'Prioritisation frameworks', 40), act('Draft a quarterly roadmap', 'Roadmaps', 32)]),
      mod('m3', 'Ship', [act('Write a PRD', 'Writing great PRDs', 45, 'task', true), act('Define success metrics', 'Product metrics', 28)]),
    ],
  },
  {
    id: 'c-fe', slug: 'frontend-development-with-react', title: 'Frontend Development with React',
    tagline: 'Build responsive, accessible web apps with modern React.',
    description: 'Go from HTML fundamentals to deploying a React app. Every lesson is attached to a coding task reviewed by an instructor.',
    category: 'Engineering', level: 'Intermediate', durationWeeks: 10, hoursTotal: 48, price: 120000, accent: 'blue', icon: 'code',
    skills: ['HTML & CSS', 'JavaScript', 'React', 'TypeScript', 'Accessibility', 'Git', 'Deployment'],
    outcomes: ['Build responsive layouts', 'Write reusable React components', 'Fetch and render API data', 'Deploy a production app'],
    liveClasses: 8, instructor: 'Tobi Adebayo', rating: 4.8, learners: 1520, status: 'published',
    modules: [
      mod('m1', 'Web Foundations', [act('Build a responsive profile card', 'Semantic HTML & CSS', 50), act('Make it accessible', 'Accessibility basics', 30)]),
      mod('m2', 'React', [act('Build a todo app with state', 'React state & props', 60, 'task', true), act('Fetch and display data', 'Effects & data fetching', 45)]),
      mod('m3', 'Ship It', [act('Deploy your app', 'Deployment', 25), act('Capstone project', 'Capstone briefing', 30, 'task', true)]),
    ],
  },
  {
    id: 'c-data', slug: 'data-analysis-excel-sql', title: 'Data Analysis with Excel & SQL',
    tagline: 'Turn messy spreadsheets into decisions with Excel, SQL and clear dashboards.',
    description: 'Practical analysis on real Nigerian business datasets — clean, query, visualise and present.',
    category: 'Data', level: 'Beginner', durationWeeks: 6, hoursTotal: 26, price: 65000, accent: 'green', icon: 'data',
    skills: ['Excel', 'Pivot tables', 'SQL', 'Data cleaning', 'Dashboards', 'Storytelling'],
    outcomes: ['Clean a raw dataset', 'Write SQL joins and aggregations', 'Build a sales dashboard', 'Present insights to stakeholders'],
    liveClasses: 4, instructor: 'Aisha Bello', rating: 4.7, learners: 980, status: 'published',
    modules: [
      mod('m1', 'Spreadsheets', [act('Clean a sales dataset', 'Data cleaning in Excel', 40), act('Summarise with pivot tables', 'Pivot tables', 35)]),
      mod('m2', 'SQL', [act('Answer 10 business questions in SQL', 'SQL fundamentals', 55, 'task', true), act('SQL checkpoint', 'Joins recap', 10, 'assessment')]),
      mod('m3', 'Communicate', [act('Build and present a dashboard', 'Dashboards & storytelling', 45, 'task', true)]),
    ],
  },
  {
    id: 'c-mkt', slug: 'digital-marketing-growth', title: 'Digital Marketing & Growth',
    tagline: 'Plan, launch and measure campaigns that actually grow a business.',
    description: 'Content, social, paid and email — each module ends with a campaign you plan and a reviewer critiques.',
    category: 'Marketing', level: 'Beginner', durationWeeks: 5, hoursTotal: 20, price: 55000, accent: 'orange', icon: 'marketing',
    skills: ['Positioning', 'Content strategy', 'Social media', 'Paid ads', 'Email marketing', 'Analytics'],
    outcomes: ['Define a target audience and positioning', 'Plan a 30-day content calendar', 'Set up and measure a paid campaign'],
    liveClasses: 3, instructor: 'Kemi Lawal', rating: 4.6, learners: 720, status: 'published',
    modules: [
      mod('m1', 'Strategy', [act('Write a positioning statement', 'Positioning', 30), act('Build audience personas', 'Audiences', 28)]),
      mod('m2', 'Execution', [act('Plan a 30-day content calendar', 'Content strategy', 40, 'task', true), act('Design a paid ad campaign', 'Paid acquisition', 42)]),
    ],
  },
  {
    id: 'c-career', slug: 'career-readiness-cv-interviews', title: 'Career Readiness: CV & Interviews',
    tagline: 'Land interviews and turn them into offers in the tech industry.',
    description: 'A short, high-impact course: rewrite your CV, build a LinkedIn presence and rehearse interviews with feedback.',
    category: 'Career', level: 'Beginner', durationWeeks: 3, hoursTotal: 10, price: 35000, accent: 'yellow', icon: 'career',
    skills: ['CV writing', 'LinkedIn', 'Storytelling', 'Interviewing', 'Negotiation'],
    outcomes: ['Produce an ATS-friendly CV', 'Optimise your LinkedIn profile', 'Answer behavioural questions with STAR'],
    liveClasses: 2, instructor: 'Bola Ade', rating: 4.9, learners: 2100, status: 'published',
    modules: [
      mod('m1', 'Your story', [act('Rewrite your CV', 'CVs that get interviews', 30), act('Upgrade your LinkedIn', 'LinkedIn for tech', 22)]),
      mod('m2', 'Interviews', [act('Record a mock interview', 'Interview techniques', 35, 'task', true)]),
    ],
  },
  {
    id: 'c-sec', slug: 'cybersecurity-fundamentals', title: 'Cybersecurity Fundamentals',
    tagline: 'Understand threats and protect systems, networks and people.',
    description: 'Hands-on labs covering networking, common attacks and defensive practice for aspiring security analysts.',
    category: 'Engineering', level: 'Advanced', durationWeeks: 8, hoursTotal: 36, price: 110000, accent: 'black', icon: 'security',
    skills: ['Networking', 'Threat modelling', 'Linux', 'Incident response', 'OWASP Top 10'],
    outcomes: ['Map a small network', 'Identify OWASP Top 10 risks in an app', 'Write an incident response report'],
    liveClasses: 6, instructor: 'Emeka Eze', rating: 4.7, learners: 540, status: 'published',
    modules: [
      mod('m1', 'Foundations', [act('Map a home network', 'Networking basics', 45), act('Harden a Linux server', 'Linux security', 50)]),
      mod('m2', 'Defend', [act('Find vulnerabilities in a demo app', 'OWASP Top 10', 55, 'task', true), act('Write an incident report', 'Incident response', 40)]),
    ],
  },
  {
    id: 'c-nocode', slug: 'no-code-product-building', title: 'No-Code Product Building',
    tagline: 'Launch a working product without writing code.',
    description: 'Use modern no-code tools to validate an idea, build an MVP and collect your first users.',
    category: 'Product', level: 'Beginner', durationWeeks: 4, hoursTotal: 16, price: 45000, accent: 'pink', icon: 'nocode',
    skills: ['Idea validation', 'Webflow', 'Airtable', 'Automation', 'Launch'],
    outcomes: ['Validate an idea with a landing page', 'Build a database-backed MVP', 'Automate onboarding emails'],
    liveClasses: 2, instructor: 'Zainab Musa', rating: 4.6, learners: 410, status: 'published',
    modules: [
      mod('m1', 'Validate', [act('Launch a waitlist page', 'Landing pages that convert', 35)]),
      mod('m2', 'Build', [act('Build your MVP', 'No-code databases', 50, 'task', true), act('Automate onboarding', 'Automations', 30)]),
    ],
  },
];

/** Pristine copy for seeding / demo reset (COURSES itself is kept in sync with editable store state). */
export const DEFAULT_COURSES: Course[] = JSON.parse(JSON.stringify(COURSES));

export const getCourseFromList = (courses: readonly Course[], id: string) => courses.find((c) => c.id === id);
export const getCourseBySlug = (slug: string) => COURSES.find((c) => c.slug === slug);
export const getCourseById = (id: string) => getCourseFromList(COURSES, id);

export const courseStats = (c: Course) => {
  const acts = c.modules.flatMap((m) => m.activities);
  return {
    lessons: acts.length,
    tasks: acts.filter((a) => a.kind === 'task').length,
    assessments: acts.filter((a) => a.kind === 'assessment').length,
    minutes: acts.reduce((s, a) => s + a.lessonMins + (a.extraLessons || []).reduce((n, x) => n + (x.mins || 0), 0), 0),
  };
};
