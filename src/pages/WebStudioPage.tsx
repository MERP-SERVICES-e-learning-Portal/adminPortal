import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  MessageSquare,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  PageSkeleton,
  Select,
  Switch,
  Tabs,
  TextArea,
  TextInput,
  useToast,
} from '@/components/ui';
import { backendApi, type BackendCourse } from '@/lib/backendApi';

interface SiteConfigData {
  promo: {
    enabled: boolean;
    badge: string;
    message: string;
    ctaLabel: string;
    ctaHref: string;
  };
  hero: {
    eyebrow: string;
    quickSearchTopics: string[];
    disciplines: Array<{
      label: string;
      badge: string;
      outcome: string;
      description: string;
      courseId?: string;
    }>;
  };
  merp500: {
    eyebrow: string;
    headlinePrefix: string;
    headlineAccent: string;
    headlineSuffix: string;
    description: string;
    ctaLabel: string;
    sprintWeeks: Array<{
      id: string;
      label: string;
      title: string;
      detail: string;
      deliverable: string;
    }>;
  };
  testimonials: Array<{
    name: string;
    role: string;
    track: string;
    quote: string;
    avatarUrl?: string;
    rating?: number;
    cohort?: string;
    featured?: boolean;
  }>;
  faqs: Array<{
    question: string;
    answer: string;
  }>;
  sections: {
    showPromoBanner: boolean;
    showToolsStrip: boolean;
    showMerp500Band: boolean;
    showTeamsSection: boolean;
    showAlumniSection: boolean;
    showFaqSection: boolean;
  };
  categories?: Array<{
    slug: string;
    name: string;
    category: string;
    description: string;
  }>;
  about?: {
    eyebrow: string;
    headlinePrefix: string;
    headlineAccent: string;
    description: string;
    audienceEyebrow: string;
    audienceTitle: string;
    audienceAccent: string;
    audienceDescription: string;
  };
  contact?: {
    eyebrow: string;
    headlinePrefix: string;
    headlineAccent: string;
    description: string;
    admissionsEmail: string;
    teamsEmail: string;
    studioHours: string;
    slaNote: string;
    topics: Array<{
      id: string;
      label: string;
      placeholder: string;
    }>;
  };
  version?: number;
  updatedAt?: string;
}

interface SiteFeedbackItem {
  id: string;
  name: string;
  role: string;
  track: string;
  rating: number;
  quote: string;
  avatarUrl?: string | null;
  source: string;
  status: 'PENDING' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  createdAt: string;
}

interface SupportTicketSummary {
  id: string;
  ticketNumber: string;
  name: string;
  email: string;
  topic: string;
  source: string;
  status: 'QUEUED' | 'ACTIVE' | 'RESOLVED';
  updatedAt: string;
}

function parseTestimonialsUpload(raw: string, fileName: string): SiteConfigData['testimonials'] {
  if (fileName.toLowerCase().endsWith('.json')) {
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.testimonials) ? parsed.testimonials : [];
    return list
      .filter((x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((x: Record<string, unknown>) => ({
        name: String(x.name ?? '').trim() || 'Graduate',
        role: String(x.role ?? '').trim() || 'Designer / Engineer',
        track: String(x.track ?? '').trim() || 'MERP Academy',
        quote: String(x.quote ?? '').trim(),
        ...(x.avatarUrl ? { avatarUrl: String(x.avatarUrl).trim() } : {}),
        ...(x.cohort ? { cohort: String(x.cohort).trim() } : {}),
        ...(x.rating ? { rating: Number(x.rating) } : {}),
      }))
      .filter((t: { quote: string }) => t.quote.length > 0);
  }

  // Simple CSV parser: name,role,track,quote,cohort,rating,avatarUrl
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxOf = (key: string) => headers.indexOf(key);
  return lines.slice(1).flatMap((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const quote = cols[idxOf('quote')] ?? '';
    if (!quote) return [];
    const ratingRaw = Number(cols[idxOf('rating')]);
    return [{
      name: cols[idxOf('name')] || 'Graduate',
      role: cols[idxOf('role')] || 'Designer / Engineer',
      track: cols[idxOf('track')] || 'MERP Academy',
      quote,
      ...(cols[idxOf('cohort')] ? { cohort: cols[idxOf('cohort')] } : {}),
      ...(cols[idxOf('avatarurl')] ? { avatarUrl: cols[idxOf('avatarurl')] } : {}),
      ...(!Number.isNaN(ratingRaw) && ratingRaw >= 1 && ratingRaw <= 5 ? { rating: ratingRaw } : {}),
    }];
  });
}

type StudioTab = 'overview' | 'testimonials' | 'aboutContact' | 'promo' | 'hero' | 'content' | 'categories' | 'sections';

export default function WebStudioPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<StudioTab>('overview');
  const [saving, setSaving] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [draft, setDraft] = useState<SiteConfigData | null>(null);
  const bulkInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-web-studio'],
    queryFn: () => backendApi.webStudio.getConfig<SiteConfigData>(),
  });

  const { data: ticketsRes } = useQuery({
    queryKey: ['admin-support-tickets-summary'],
    queryFn: () => backendApi.webStudio.listSupportSessions<SupportTicketSummary>({ limit: 25 }),
  });

  const { data: subsRes } = useQuery({
    queryKey: ['admin-subscribers-summary'],
    queryFn: () => backendApi.webStudio.listSubscribers<{ id: string }>({ limit: 1 }),
  });

  const { data: waitlistRes } = useQuery({
    queryKey: ['admin-waitlist-summary'],
    queryFn: () => backendApi.webStudio.listWaitlist<{ id: string }>({ limit: 1 }),
  });

  const { data: feedbackRes } = useQuery({
    queryKey: ['admin-web-studio-feedback'],
    queryFn: () => backendApi.webStudio.listFeedback<SiteFeedbackItem>({ limit: 50 }),
  });

  const { data: coursesRes } = useQuery({
    queryKey: ['admin-web-studio-courses'],
    queryFn: () => backendApi.admin.listOrgCourses({ limit: 50 }),
  });
  const publishedCourses = Array.isArray(coursesRes) ? coursesRes : coursesRes?.items ?? [];
  const tickets = ticketsRes?.items ?? [];
  const feedbacks = feedbackRes?.items ?? [];

  useEffect(() => {
    if (data) setDraft(data);
  }, [data]);

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const updated = await backendApi.webStudio.updateConfig<SiteConfigData>({
        promo: draft.promo,
        hero: draft.hero,
        merp500: draft.merp500,
        testimonials: draft.testimonials,
        faqs: draft.faqs,
        sections: draft.sections,
        categories: draft.categories ?? [],
        about: draft.about,
        contact: draft.contact,
      });
      setDraft(updated);
      await qc.invalidateQueries({ queryKey: ['admin-web-studio'] });
      toast(`Published live changes (v${updated.version ?? 1}).`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save site configuration.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (idx: number, file: File) => {
    if (!draft) return;
    setUploadingIdx(idx);
    try {
      const presigned = await backendApi.storageVault.presign({
        filename: file.name,
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        folderPath: 'testimonials',
      });
      const putRes = await fetch(presigned.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'image/jpeg' },
        body: file,
      });
      if (!putRes.ok) throw new Error('Storage upload failed');
      await backendApi.storageVault.confirm(presigned.storageObjectId, file.size);
      const { url } = await backendApi.storageVault.getDownloadUrl(presigned.storageObjectId);
      const next = [...draft.testimonials];
      next[idx] = { ...next[idx], avatarUrl: url };
      setDraft({ ...draft, testimonials: next });
      toast('Photo uploaded. Click Publish Changes to make it live.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Photo upload unavailable; you can paste an image URL instead.', 'danger');
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleBulkUpload = async (file: File) => {
    if (!draft) return;
    try {
      const text = await file.text();
      const imported = parseTestimonialsUpload(text, file.name);
      if (imported.length === 0) {
        toast('No valid testimonials found in file.', 'danger');
        return;
      }
      setDraft({ ...draft, testimonials: [...imported, ...draft.testimonials] });
      toast(`Imported ${imported.length} testimonial(s). Review and click Publish Changes.`, 'success');
    } catch {
      toast('Unable to parse file. Use JSON array or CSV with name,role,track,quote columns.', 'danger');
    }
  };

  const handleFeedbackAction = async (
    id: string,
    status: 'PUBLISHED' | 'ARCHIVED',
  ) => {
    try {
      await backendApi.webStudio.updateFeedbackStatus(id, status);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['admin-web-studio-feedback'] }),
        qc.invalidateQueries({ queryKey: ['admin-web-studio'] }),
      ]);
      toast(
        status === 'PUBLISHED'
          ? 'Feedback promoted and published to live Testimonials!'
          : 'Feedback archived.',
        'success',
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update feedback status.', 'danger');
    }
  };

  if (isLoading || !draft) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="No-Code CMS"
        title="Web Experience Studio"
        description="Edit live promotions, hero messaging, alumni stories, FAQs, and section visibility—published instantly to the public portal without code deployments."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {draft.version && <Badge tone="brand">Live v{draft.version}</Badge>}
            <Button
              variant="ghost"
              size="small"
              iconRight={ExternalLink}
              onClick={() => window.open('http://localhost:5173', '_blank', 'noopener,noreferrer')}
            >
              Preview Site
            </Button>
            <Button variant="primary" size="small" icon={Save} loading={saving} onClick={handleSave}>
              Publish Changes
            </Button>
          </div>
        }
      />

      <Card className="p-4 border-line bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-label-md font-semibold text-fg">
            Public Website CMS (Isolated from LMS Core)
          </p>
          <p className="text-caption text-fg-secondary">
            Changes published here update the public storefront, promotional banners, FAQs, and catalog tracks without altering student enrollments, grades, or certificates.
          </p>
        </div>
        <Button to="/inbox" variant="secondary" size="small">
          View Leads & Support Origin
        </Button>
      </Card>

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as StudioTab)}
        options={[
          { value: 'overview', label: 'Dashboard' },
          { value: 'testimonials', label: `Testimonials & Feedbacks (${draft.testimonials.length})` },
          { value: 'aboutContact', label: 'About & Contact' },
          { value: 'promo', label: 'Promo Banner' },
          { value: 'hero', label: 'Hero & Search' },
          { value: 'content', label: 'FAQs & MERP 500' },
          { value: 'categories', label: 'Categories & Tracks' },
          { value: 'sections', label: 'Section Visibility' },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 space-y-1.5">
              <div className="flex items-center justify-between text-caption uppercase tracking-wider text-fg-tertiary">
                <span>Open Inquiries</span>
                <MessageSquare className="w-4 h-4 text-fg-brand" />
              </div>
              <p className="font-display font-bold text-display-md text-fg">
                {tickets.filter((t) => t.status !== 'RESOLVED').length}
              </p>
              <p className="text-caption text-fg-secondary">
                {tickets.filter((t) => t.source?.toLowerCase().includes('contact')).length} from Contact Us · {tickets.length} total
              </p>
            </Card>
            <Card className="p-5 space-y-1.5">
              <div className="flex items-center justify-between text-caption uppercase tracking-wider text-fg-tertiary">
                <span>Course Waitlist</span>
                <Sparkles className="w-4 h-4 text-fg-brand" />
              </div>
              <p className="font-display font-bold text-display-md text-fg">
                {waitlistRes?.total ?? 0}
              </p>
              <p className="text-caption text-fg-secondary">Learners awaiting upcoming tracks</p>
            </Card>
            <Card className="p-5 space-y-1.5">
              <div className="flex items-center justify-between text-caption uppercase tracking-wider text-fg-tertiary">
                <span>Subscribers</span>
                <Users className="w-4 h-4 text-fg-brand" />
              </div>
              <p className="font-display font-bold text-display-md text-fg">
                {subsRes?.total ?? 0}
              </p>
              <p className="text-caption text-fg-secondary">Newsletter &amp; cohort updates</p>
            </Card>
            <Card className="p-5 space-y-1.5">
              <div className="flex items-center justify-between text-caption uppercase tracking-wider text-fg-tertiary">
                <span>Testimonials &amp; Feedbacks</span>
                <Star className="w-4 h-4 text-fg-brand" />
              </div>
              <p className="font-display font-bold text-display-md text-fg">
                {draft.testimonials.length}
              </p>
              <p className="text-caption text-fg-secondary">
                {feedbacks.filter((f) => f.status === 'PENDING').length} pending review · v{draft.version ?? 1}
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card className="lg:col-span-7 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-title-md font-semibold text-fg">Recent Contact &amp; Support Inquiries</h2>
                  <p className="text-caption text-fg-secondary">Latest submissions from Contact Us and Live Support</p>
                </div>
                <Button to="/inbox" variant="secondary" size="small" iconRight={ArrowUpRight}>
                  Open Inbox
                </Button>
              </div>
              {tickets.length === 0 ? (
                <p className="text-body-sm text-fg-secondary py-6 text-center">No inquiries captured yet.</p>
              ) : (
                <div className="divide-y divide-line-subtle">
                  {tickets.slice(0, 5).map((t) => (
                    <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-label-md font-semibold text-fg truncate">
                          {t.name} <span className="font-normal text-fg-secondary">· {t.topic}</span>
                        </p>
                        <p className="text-caption text-fg-tertiary truncate">
                          {t.ticketNumber} · {t.source === 'CONTACT_FORM' ? 'Contact Us Page' : t.source}
                        </p>
                      </div>
                      <Badge tone={t.status === 'RESOLVED' ? 'success' : t.status === 'ACTIVE' ? 'brand' : 'warning'}>
                        {t.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-5 p-5 space-y-4">
              <h2 className="text-title-md font-semibold text-fg">Quick Studio Actions</h2>
              <div className="grid grid-cols-1 gap-2.5">
                <Button variant="secondary" size="medium" onClick={() => setTab('testimonials')}>
                  Manage Testimonials &amp; Upload Feedbacks
                </Button>
                <Button variant="secondary" size="medium" onClick={() => setTab('aboutContact')}>
                  Edit Contact Channels &amp; About Us
                </Button>
                <Button variant="secondary" size="medium" onClick={() => setTab('hero')}>
                  Configure Hero &amp; Featured Tracks
                </Button>
                <Button variant="secondary" size="medium" onClick={() => setTab('promo')}>
                  Update Top Promo Banner
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'testimonials' && (
        <div className="space-y-8 max-w-[960px]">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-title-lg font-semibold text-fg">Incoming Feedbacks Queue</h2>
                <p className="text-caption text-fg-secondary">
                  Review learner and visitor feedback and promote top stories straight to the live landing page.
                </p>
              </div>
              <Badge tone="brand">{feedbacks.filter((f) => f.status === 'PENDING').length} Pending</Badge>
            </div>
            {feedbacks.length === 0 ? (
              <p className="text-body-sm text-fg-secondary py-4">No incoming feedbacks yet.</p>
            ) : (
              <div className="space-y-3">
                {feedbacks.map((fb) => (
                  <div key={fb.id} className="rounded-xl border border-line bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-label-md font-semibold text-fg">{fb.name}</span>
                        <span className="text-caption text-fg-secondary">{fb.role} · {fb.track}</span>
                        <Badge tone={fb.status === 'PUBLISHED' ? 'success' : fb.status === 'ARCHIVED' ? 'neutral' : 'warning'}>
                          {fb.status}
                        </Badge>
                      </div>
                      <p className="text-body-sm text-fg-secondary">“{fb.quote}”</p>
                    </div>
                    {fb.status !== 'PUBLISHED' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="primary"
                          size="small"
                          icon={CheckCircle2}
                          onClick={() => void handleFeedbackAction(fb.id, 'PUBLISHED')}
                        >
                          Publish
                        </Button>
                        {fb.status !== 'ARCHIVED' && (
                          <Button
                            variant="ghost"
                            size="small"
                            icon={Archive}
                            onClick={() => void handleFeedbackAction(fb.id, 'ARCHIVED')}
                          >
                            Archive
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-title-lg font-semibold text-fg">Published Alumni Testimonials</h2>
                <p className="text-caption text-fg-secondary">
                  Upload photos, bulk-import CSV/JSON testimonials, or add entries manually.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={bulkInputRef}
                  type="file"
                  accept=".csv,.json,application/json,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleBulkUpload(f);
                    e.target.value = '';
                  }}
                />
                <Button
                  variant="secondary"
                  size="small"
                  icon={Upload}
                  onClick={() => bulkInputRef.current?.click()}
                >
                  Bulk Upload (CSV / JSON)
                </Button>
                <Button
                  variant="secondary"
                  size="small"
                  icon={Plus}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      testimonials: [
                        ...draft.testimonials,
                        { name: 'New Graduate', role: 'Product Designer', track: 'UI/UX Design', quote: '', rating: 5 },
                      ],
                    })
                  }
                >
                  Add Testimonial
                </Button>
              </div>
            </div>

            {draft.testimonials.map((item, idx) => (
              <Card key={idx} className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {item.avatarUrl ? (
                      <img src={item.avatarUrl} alt={item.name} className="w-10 h-10 rounded-full object-cover border border-line" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-brand-subtle text-fg-brand flex items-center justify-center font-semibold text-label-md">
                        {item.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <Badge tone="neutral">Story #{idx + 1}</Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        testimonials: draft.testimonials.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-fg-danger hover:underline inline-flex items-center gap-1 text-caption"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <TextInput
                    label="Name"
                    value={item.name}
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...item, name: e.target.value };
                      setDraft({ ...draft, testimonials: next });
                    }}
                  />
                  <TextInput
                    label="Role"
                    value={item.role}
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...item, role: e.target.value };
                      setDraft({ ...draft, testimonials: next });
                    }}
                  />
                  <TextInput
                    label="Track"
                    value={item.track}
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...item, track: e.target.value };
                      setDraft({ ...draft, testimonials: next });
                    }}
                  />
                  <TextInput
                    label="Cohort (optional)"
                    value={item.cohort ?? ''}
                    placeholder="MERP 500 · Q4"
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...item, cohort: e.target.value || undefined };
                      setDraft({ ...draft, testimonials: next });
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-9">
                    <TextInput
                      label="Avatar / Photo URL"
                      value={item.avatarUrl ?? ''}
                      placeholder="https://... or upload a photo"
                      onChange={(e) => {
                        const next = [...draft.testimonials];
                        next[idx] = { ...item, avatarUrl: e.target.value || undefined };
                        setDraft({ ...draft, testimonials: next });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 h-10 text-label-sm font-medium text-fg cursor-pointer hover:border-line-strong">
                      <ImagePlus className="w-4 h-4" />
                      <span>{uploadingIdx === idx ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingIdx === idx}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleAvatarUpload(idx, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                <TextArea
                  label="Quote"
                  rows={2}
                  value={item.quote}
                  onChange={(e) => {
                    const next = [...draft.testimonials];
                    next[idx] = { ...item, quote: e.target.value };
                    setDraft({ ...draft, testimonials: next });
                  }}
                />
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'aboutContact' && (
        <div className="space-y-8 max-w-[920px]">
          <Card className="p-6 space-y-4">
            <h2 className="text-title-lg font-semibold text-fg">Contact Us Page &amp; Channels</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                label="Admissions Email"
                value={draft.contact?.admissionsEmail ?? 'admissions@merpacademy.com'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...(draft.contact ?? ({} as NonNullable<SiteConfigData['contact']>)), admissionsEmail: e.target.value },
                  })
                }
              />
              <TextInput
                label="Teams & Enterprise Email"
                value={draft.contact?.teamsEmail ?? 'teams@merpacademy.com'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...(draft.contact ?? ({} as NonNullable<SiteConfigData['contact']>)), teamsEmail: e.target.value },
                  })
                }
              />
              <TextInput
                label="Studio Hours"
                value={draft.contact?.studioHours ?? 'Mon – Sat · 9:00 – 18:00 WAT'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...(draft.contact ?? ({} as NonNullable<SiteConfigData['contact']>)), studioHours: e.target.value },
                  })
                }
              />
              <TextInput
                label="Hero Eyebrow"
                value={draft.contact?.eyebrow ?? 'Contact & Admissions'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...(draft.contact ?? ({} as NonNullable<SiteConfigData['contact']>)), eyebrow: e.target.value },
                  })
                }
              />
            </div>
            <TextInput
              label="Response SLA Note"
              value={draft.contact?.slaNote ?? 'Every inquiry receives a tracked ticket with replies typically under 4 business hours.'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  contact: { ...(draft.contact ?? ({} as NonNullable<SiteConfigData['contact']>)), slaNote: e.target.value },
                })
              }
            />
            <TextArea
              label="Contact Hero Description"
              rows={2}
              value={draft.contact?.description ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  contact: { ...(draft.contact ?? ({} as NonNullable<SiteConfigData['contact']>)), description: e.target.value },
                })
              }
            />
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-title-lg font-semibold text-fg">About Us Page Copy</h2>
            <TextInput
              label="Hero Eyebrow"
              value={draft.about?.eyebrow ?? 'MERP Design & Engineering Academy'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  about: { ...(draft.about ?? ({} as NonNullable<SiteConfigData['about']>)), eyebrow: e.target.value },
                })
              }
            />
            <TextArea
              label="Hero Mission Description"
              rows={3}
              value={draft.about?.description ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  about: { ...(draft.about ?? ({} as NonNullable<SiteConfigData['about']>)), description: e.target.value },
                })
              }
            />
            <TextArea
              label="Who We Are For Description"
              rows={3}
              value={draft.about?.audienceDescription ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  about: { ...(draft.about ?? ({} as NonNullable<SiteConfigData['about']>)), audienceDescription: e.target.value },
                })
              }
            />
          </Card>
        </div>
      )}

      {tab === 'promo' && (
        <Card className="p-6 space-y-5 max-w-[780px]">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-line-subtle">
            <div>
              <h2 className="text-title-lg font-semibold text-fg">Top Announcement Banner</h2>
              <p className="text-body-sm text-fg-secondary">
                Controls the high-visibility banner pinned above the public navigation bar.
              </p>
            </div>
            <Switch
              checked={draft.promo.enabled}
              onChange={(checked) =>
                setDraft({ ...draft, promo: { ...draft.promo, enabled: checked } })
              }
              label="Active"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextInput
              label="Badge Label"
              value={draft.promo.badge}
              onChange={(e) => setDraft({ ...draft, promo: { ...draft.promo, badge: e.target.value } })}
            />
            <TextInput
              label="CTA Button Label"
              value={draft.promo.ctaLabel}
              onChange={(e) =>
                setDraft({ ...draft, promo: { ...draft.promo, ctaLabel: e.target.value } })
              }
            />
          </div>
          <TextInput
            label="Destination Route / URL"
            value={draft.promo.ctaHref}
            onChange={(e) =>
              setDraft({ ...draft, promo: { ...draft.promo, ctaHref: e.target.value } })
            }
          />
          <TextArea
            label="Announcement Message"
            rows={2}
            value={draft.promo.message}
            onChange={(e) =>
              setDraft({ ...draft, promo: { ...draft.promo, message: e.target.value } })
            }
          />
        </Card>
      )}

      {tab === 'hero' && (
        <div className="space-y-6 max-w-[920px]">
          <Card className="p-6 space-y-4">
            <h2 className="text-title-lg font-semibold text-fg">Hero Eyebrow &amp; Quick Search Pills</h2>
            <TextInput
              label="Eyebrow Label"
              value={draft.hero.eyebrow}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, eyebrow: e.target.value } })}
            />
            <TextInput
              label="Quick Search Pills (comma-separated)"
              value={draft.hero.quickSearchTopics.join(', ')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  hero: {
                    ...draft.hero,
                    quickSearchTopics: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  },
                })
              }
            />
          </Card>

          <div className="space-y-4">
            <h2 className="text-title-lg font-semibold text-fg">Rotating Hero Disciplines</h2>
            {draft.hero.disciplines.map((disc, idx) => (
              <Card key={idx} className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <Badge tone="neutral">Slide 0{idx + 1}</Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <TextInput
                    label="Discipline Title"
                    value={disc.label}
                    onChange={(e) => {
                      const next = [...draft.hero.disciplines];
                      next[idx] = { ...disc, label: e.target.value };
                      setDraft({ ...draft, hero: { ...draft.hero, disciplines: next } });
                    }}
                  />
                  <TextInput
                    label="Stage Badge"
                    value={disc.badge}
                    onChange={(e) => {
                      const next = [...draft.hero.disciplines];
                      next[idx] = { ...disc, badge: e.target.value };
                      setDraft({ ...draft, hero: { ...draft.hero, disciplines: next } });
                    }}
                  />
                  <TextInput
                    label="Outcome Pill"
                    value={disc.outcome}
                    onChange={(e) => {
                      const next = [...draft.hero.disciplines];
                      next[idx] = { ...disc, outcome: e.target.value };
                      setDraft({ ...draft, hero: { ...draft.hero, disciplines: next } });
                    }}
                  />
                </div>
                <Select
                  label="Linked Hero Course (3D Card)"
                  value={disc.courseId ?? ''}
                  onChange={(e) => {
                    const next = [...draft.hero.disciplines];
                    next[idx] = { ...disc, courseId: e.target.value || undefined };
                    setDraft({ ...draft, hero: { ...draft.hero, disciplines: next } });
                  }}
                  options={[
                    { value: '', label: 'Auto (Backfill from top published courses)' },
                    ...publishedCourses.map((c) => ({
                      value: c.id,
                      label: `${c.title}${c.category ? ` (${c.category})` : ''}`,
                    })),
                  ]}
                />
                <TextArea
                  label="Hero Description"
                  rows={2}
                  value={disc.description}
                  onChange={(e) => {
                    const next = [...draft.hero.disciplines];
                    next[idx] = { ...disc, description: e.target.value };
                    setDraft({ ...draft, hero: { ...draft.hero, disciplines: next } });
                  }}
                />
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'content' && (
        <div className="space-y-8 max-w-[920px]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-title-lg font-semibold text-fg">Frequently Asked Questions</h2>
              <Button
                variant="secondary"
                size="small"
                icon={Plus}
                onClick={() =>
                  setDraft({
                    ...draft,
                    faqs: [...draft.faqs, { question: 'New question?', answer: '' }],
                  })
                }
              >
                Add FAQ
              </Button>
            </div>
            {draft.faqs.map((faq, idx) => (
              <Card key={idx} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge tone="neutral">FAQ #{idx + 1}</Badge>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, faqs: draft.faqs.filter((_, i) => i !== idx) })
                    }
                    className="text-fg-danger hover:underline inline-flex items-center gap-1 text-caption"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
                <TextInput
                  label="Question"
                  value={faq.question}
                  onChange={(e) => {
                    const next = [...draft.faqs];
                    next[idx] = { ...faq, question: e.target.value };
                    setDraft({ ...draft, faqs: next });
                  }}
                />
                <TextArea
                  label="Answer"
                  rows={2}
                  value={faq.answer}
                  onChange={(e) => {
                    const next = [...draft.faqs];
                    next[idx] = { ...faq, answer: e.target.value };
                    setDraft({ ...draft, faqs: next });
                  }}
                />
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="space-y-4 max-w-[920px]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-title-lg font-semibold text-fg">Header Mega-Menu &amp; Catalogue Tracks</h2>
              <p className="text-body-sm text-fg-secondary">
                Tracks listed here appear in the Courses dropdown and Category tabs—showing &ldquo;Coming Soon&rdquo; until you publish a matching course.
              </p>
            </div>
            <Button
              variant="secondary"
              size="small"
              icon={Plus}
              onClick={() =>
                setDraft({
                  ...draft,
                  categories: [
                    ...(draft.categories ?? []),
                    { slug: 'new-track', name: 'New Track', category: 'Engineering', description: '' },
                  ],
                })
              }
            >
              Add Track
            </Button>
          </div>
          {(draft.categories ?? []).map((cat, idx) => (
            <Card key={idx} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Badge tone="neutral">Track #{idx + 1}</Badge>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      categories: (draft.categories ?? []).filter((_, i) => i !== idx),
                    })
                  }
                  className="text-fg-danger hover:underline inline-flex items-center gap-1 text-caption"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <TextInput
                  label="Track Name"
                  value={cat.name}
                  onChange={(e) => {
                    const next = [...(draft.categories ?? [])];
                    next[idx] = { ...cat, name: e.target.value };
                    setDraft({ ...draft, categories: next });
                  }}
                />
                <TextInput
                  label="Parent Category"
                  value={cat.category}
                  onChange={(e) => {
                    const next = [...(draft.categories ?? [])];
                    next[idx] = { ...cat, category: e.target.value };
                    setDraft({ ...draft, categories: next });
                  }}
                />
                <TextInput
                  label="URL Slug"
                  value={cat.slug}
                  onChange={(e) => {
                    const next = [...(draft.categories ?? [])];
                    next[idx] = { ...cat, slug: e.target.value };
                    setDraft({ ...draft, categories: next });
                  }}
                />
              </div>
              <TextInput
                label="Short Description"
                value={cat.description}
                onChange={(e) => {
                  const next = [...(draft.categories ?? [])];
                  next[idx] = { ...cat, description: e.target.value };
                  setDraft({ ...draft, categories: next });
                }}
              />
            </Card>
          ))}
        </div>
      )}

      {tab === 'sections' && (
        <Card className="p-6 max-w-[680px] divide-y divide-line-subtle">
          {(
            [
              ['showPromoBanner', 'Top Promo Announcement Banner'],
              ['showToolsStrip', 'Industry Stack Marquee Strip'],
              ['showMerp500Band', 'MERP 500 Sprint Roadmap Band'],
              ['showTeamsSection', 'For Organizations (B2B) Section'],
              ['showAlumniSection', 'Alumni Stories Section'],
              ['showFaqSection', 'Common Questions (FAQ) Section'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
              <span className="text-label-lg text-fg">{label}</span>
              <Switch
                label=""
                checked={draft.sections[key]}
                onChange={(checked) =>
                  setDraft({ ...draft, sections: { ...draft.sections, [key]: checked } })
                }
              />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
