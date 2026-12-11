import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle, Building2, CalendarHeart, CheckCircle2, Mail, Newspaper,
  Send, Sparkles, Users,
} from 'lucide-react';
import {
  Badge, Button, Card, EmptyState, Logo, PageGrid, SectionHeader, SegmentedControl,
  Select, Stack, StatCard, TextArea, TextInput, useToast, type BadgeTone,
} from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { isValidEmail, sanitizeEmail } from '@/lib/security';
import { relativeDays } from '@/lib/utils';
import type { EmailAudience, EmailCampaignCategory } from '@/store/types';

const CATEGORY_META: Record<EmailCampaignCategory, { label: string; tone: BadgeTone }> = {
  new_month: { label: 'New month wishes', tone: 'brand' },
  newsletter: { label: 'Newsletter', tone: 'info' },
  management: { label: 'Management brief', tone: 'highlight' },
  announcement: { label: 'Announcement', tone: 'success' },
};

const TEMPLATES: {
  id: string;
  label: string;
  category: EmailCampaignCategory;
  audience: EmailAudience;
  subject: string;
  greeting: string;
  body: string;
}[] = [
  {
    id: 'new-month',
    label: 'New Month Wishes',
    category: 'new_month',
    audience: 'management',
    subject: 'Happy New Month from MERP Academy Management',
    greeting: 'Dear Management & Leadership Team,',
    body: 'Wishing you a productive, fulfilling, and high-impact new month!\n\nThank you for your continued leadership, mentorship, and commitment to building practical, career-ready talent across MERP Academy. Let’s make this month our strongest yet.',
  },
  {
    id: 'newsletter',
    label: 'Academy Newsletter',
    category: 'newsletter',
    audience: 'students',
    subject: 'MERP Academy Monthly Digest: New Labs & Live Walkthroughs',
    greeting: 'Hello MERP Learners,',
    body: 'Here is what’s new in your MERP Academy workspace this month:\n\n• Integrated hands-on tools are now live across all courses.\n• Weekly live mentor walkthroughs are open for registration.\n• Remember to ship your practical tasks to unlock your verified certificate.',
  },
  {
    id: 'mgmt-update',
    label: 'Management & Board Brief',
    category: 'management',
    audience: 'management',
    subject: 'Monthly Executive Operations & Growth Update',
    greeting: 'Dear Executive & Management Team,',
    body: 'Please find this month’s summary of academy operations, corporate partner onboarding, and learner completion milestones.\n\nOur review queues remain healthy and corporate seat utilization continues to grow across Engineering, Data, and Product Design.',
  },
  {
    id: 'partner-welcome',
    label: 'Corporate Partner Wishes',
    category: 'announcement',
    audience: 'companies',
    subject: 'Warm Wishes & Training Update for Our Corporate Partners',
    greeting: 'Dear Partner Organization Team,',
    body: 'Thank you for partnering with MERP Academy to upskill your teams. Your dedicated cohort seats and progress dashboards are active, and our mentors are ready to support your team’s hands-on deliverables.',
  },
];

export default function EmailPortalPage() {
  const A = useAdmin();
  const toast = useToast();
  const campaigns = A.state.emailCampaigns || [];

  const [tab, setTab] = useState<'compose' | 'history'>('compose');
  const [category, setCategory] = useState<EmailCampaignCategory>('new_month');
  const [audience, setAudience] = useState<EmailAudience>('management');
  const [customEmails, setCustomEmails] = useState('');
  const [subject, setSubject] = useState(TEMPLATES[0].subject);
  const [greeting, setGreeting] = useState(TEMPLATES[0].greeting);
  const [body, setBody] = useState(TEMPLATES[0].body);
  const [err, setErr] = useState<string>();

  const audienceRecipients = useMemo(() => {
    const admins = A.state.users.filter((u) => u.role === 'admin').map((u) => u.email);
    const students = A.state.users.filter((u) => u.role === 'student' && u.active).map((u) => u.email);
    const companies = (A.state.companies || [])
      .filter((c) => c.status === 'active' || c.status === 'approved')
      .map((c) => c.email);

    if (audience === 'management') {
      return { label: 'Management & Leadership', emails: admins.length ? admins : ['management@merp.academy'] };
    }
    if (audience === 'companies') {
      return { label: 'Onboarded Companies', emails: companies };
    }
    if (audience === 'students') {
      return { label: 'All Active Students', emails: students };
    }
    if (audience === 'instructors') {
      return { label: 'Instructors & Reviewers', emails: ['ifeoma@merp.academy', 'emeka@merp.academy', ...admins] };
    }
    const parsed = customEmails
      .split(/[,;\n]/)
      .map(sanitizeEmail)
      .filter(isValidEmail);
    return { label: 'Custom Recipients', emails: parsed };
  }, [A.state.companies, A.state.users, audience, customEmails]);

  const applyTemplate = (t: (typeof TEMPLATES)[number]) => {
    setCategory(t.category);
    setAudience(t.audience);
    setSubject(t.subject);
    setGreeting(t.greeting);
    setBody(t.body);
    setErr(undefined);
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    const res = A.sendEmailCampaign({
      category,
      audience,
      audienceLabel: audienceRecipients.label,
      recipientEmails: audienceRecipients.emails,
      subject,
      greeting,
      body,
    });
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setErr(undefined);
    toast(`Broadcast sent to ${audienceRecipients.label} (${audienceRecipients.emails.length})`);
    setTab('history');
  };

  const totalDelivered = campaigns.reduce((n, c) => n + c.recipientCount, 0);

  return (
    <AdminPage
      title="Email Portal"
      crumbs={[{ label: 'Business', to: '/email-portal' }, { label: 'Email Portal' }]}
      heading="Email & communications portal"
      description="Send newsletters, new month wishes to management, and corporate partner broadcasts with live preview."
      actions={
        <SegmentedControl
          ariaLabel="Email portal view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'compose', label: 'Compose & preview' },
            { value: 'history', label: 'Sent history', count: campaigns.length },
          ]}
        />
      }
    >
      <Stack gap="lg">
        <PageGrid cols={4} gap="md">
          <StatCard
            icon={Mail}
            accent="brand"
            label="Campaigns sent"
            value={String(campaigns.length)}
            footer={<span>Newsletters & executive wishes</span>}
          />
          <StatCard
            icon={Users}
            accent="green"
            label="Total recipients"
            value={String(totalDelivered)}
            footer={<span>Verified email dispatches</span>}
          />
          <StatCard
            icon={Building2}
            accent="violet"
            label="Partner contacts"
            value={String((A.state.companies || []).filter((c) => c.status === 'active' || c.status === 'approved').length)}
            footer={<span>Active & approved organizations</span>}
          />
          <StatCard
            icon={CalendarHeart}
            accent="yellow"
            label="New month templates"
            value="Ready"
            footer={<span>1-click management greetings</span>}
          />
        </PageGrid>

        {tab === 'compose' ? (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] [&>*]:min-w-0">
            {/* Composer */}
            <Card>
              <SectionHeader
                title="Compose broadcast"
                subtitle="Pick a relatable template or write a custom message"
                action={<Badge tone="brand" icon={Sparkles}>Templates ready</Badge>}
              />

              <div className="mt-4 flex flex-wrap gap-2">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTemplate(t)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-caption font-medium text-fg-secondary transition hover:border-line-focus/50 hover:text-fg"
                  >
                    <Newspaper size={13} aria-hidden />
                    {t.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSend} noValidate className="mt-5">
                <Stack gap="md">
                  {err && (
                    <p className="flex items-center gap-2 rounded-lg bg-tint-danger px-3.5 py-2.5 text-body-sm text-fg-danger" role="alert">
                      <AlertCircle size={15} aria-hidden />
                      {err}
                    </p>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select
                      label="Campaign type"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as EmailCampaignCategory)}
                      options={[
                        { value: 'new_month', label: 'New month wishes' },
                        { value: 'newsletter', label: 'Monthly newsletter' },
                        { value: 'management', label: 'Management & board brief' },
                        { value: 'announcement', label: 'Partner announcement' },
                      ]}
                    />
                    <Select
                      label="Audience"
                      value={audience}
                      onChange={(e) => setAudience(e.target.value as EmailAudience)}
                      options={[
                        { value: 'management', label: 'Management & Leadership' },
                        { value: 'companies', label: 'Onboarded Companies' },
                        { value: 'students', label: 'All Active Students' },
                        { value: 'instructors', label: 'Instructors & Reviewers' },
                        { value: 'custom', label: 'Custom email list' },
                      ]}
                      helper={`${audienceRecipients.emails.length} verified recipient${audienceRecipients.emails.length === 1 ? '' : 's'}`}
                    />
                  </div>

                  {audience === 'custom' && (
                    <TextArea
                      label="Recipient emails"
                      value={customEmails}
                      onChange={(e) => setCustomEmails(e.target.value)}
                      placeholder="Enter email addresses separated by commas or new lines"
                      className="min-h-[72px]"
                    />
                  )}

                  <TextInput
                    label="Email subject"
                    value={subject}
                    onChange={(e) => { setSubject(e.target.value); setErr(undefined); }}
                    placeholder="e.g. Happy New Month from MERP Academy"
                  />

                  <TextInput
                    label="Greeting line"
                    value={greeting}
                    onChange={(e) => setGreeting(e.target.value)}
                    placeholder="e.g. Dear Management Team,"
                  />

                  <TextArea
                    label="Message body"
                    value={body}
                    onChange={(e) => { setBody(e.target.value); setErr(undefined); }}
                    className="min-h-[160px]"
                    placeholder="Write your newsletter, wishes, or executive update..."
                  />

                  <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                    <span className="text-caption text-fg-secondary">
                      Sender: <strong className="text-fg">{A.state.settings.emailSenderName}</strong>
                    </span>
                    <Button type="submit" icon={Send}>
                      Send to {audienceRecipients.emails.length} recipient{audienceRecipients.emails.length === 1 ? '' : 's'}
                    </Button>
                  </div>
                </Stack>
              </form>
            </Card>

            {/* Live Branded Email Preview */}
            <Card padded={false} className="overflow-hidden h-fit">
              <div className="flex items-center justify-between border-b border-line bg-surface px-5 py-3.5">
                <span className="text-label-lg text-fg">Live email preview</span>
                <Badge tone={CATEGORY_META[category].tone}>{CATEGORY_META[category].label}</Badge>
              </div>
              <div className="bg-surface/40 p-5">
                <div className="overflow-hidden rounded-xl border border-line bg-canvas shadow-sm">
                  <div className="bg-gradient-to-r from-[#3A1832] via-[#551045] to-[#24101F] px-5 py-4 text-white">
                    <Logo compact />
                    <p className="mt-2 text-caption text-white/80">
                      {A.state.settings.platformName} · Official Communication
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-caption text-fg-tertiary">
                      To: {audienceRecipients.label} ({audienceRecipients.emails.length})
                    </p>
                    <h3 className="mt-1 text-h3 text-fg">{subject || 'Email subject preview'}</h3>
                    <p className="mt-4 text-body-md font-medium text-fg">{greeting || 'Dear Team,'}</p>
                    <div className="mt-2 whitespace-pre-line text-body-md text-fg-secondary">
                      {body || 'Your message preview appears here...'}
                    </div>
                    <div className="mt-6 border-t border-line pt-4 text-caption text-fg-tertiary">
                      Sent with warmth by <strong className="text-fg">{A.user?.name || 'MERP Academy Management'}</strong> · {A.state.settings.emailReplyTo}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        ) : (
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-h3 text-fg">Sent email broadcasts</h2>
              <p className="mt-0.5 text-caption text-fg-secondary">
                Complete history of newsletters, new month wishes, and executive communications.
              </p>
            </div>
            {campaigns.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={Mail}
                  title="No broadcasts sent yet"
                  description="Use the Compose tab to send your first newsletter or new month wishes."
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {campaigns.map((camp) => {
                  const meta = CATEGORY_META[camp.category];
                  return (
                    <li key={camp.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-label-lg text-fg">{camp.subject}</p>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </div>
                        <p className="mt-0.5 truncate text-caption text-fg-secondary">
                          To {camp.audienceLabel} · {camp.recipientCount} recipients · Sent by {camp.sentBy}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge tone="success" icon={CheckCircle2}>Delivered</Badge>
                        <span className="text-caption tabular text-fg-tertiary">{relativeDays(camp.sentAt)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        )}
      </Stack>
    </AdminPage>
  );
}
