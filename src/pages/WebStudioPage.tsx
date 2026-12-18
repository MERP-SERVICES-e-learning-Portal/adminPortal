import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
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
  version?: number;
  updatedAt?: string;
}

type StudioTab = 'promo' | 'hero' | 'content' | 'categories' | 'sections';

export default function WebStudioPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<StudioTab>('promo');
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<SiteConfigData | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-web-studio'],
    queryFn: () => backendApi.webStudio.getConfig<SiteConfigData>(),
  });

  const { data: coursesRes } = useQuery({
    queryKey: ['admin-web-studio-courses'],
    queryFn: () => backendApi.admin.listOrgCourses({ limit: 50 }),
  });
  const publishedCourses = Array.isArray(coursesRes) ? coursesRes : coursesRes?.items ?? [];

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
          { value: 'promo', label: 'Promo Banner' },
          { value: 'hero', label: 'Hero & Search' },
          { value: 'content', label: 'Stories & FAQs' },
          { value: 'categories', label: 'Categories & Tracks' },
          { value: 'sections', label: 'Section Visibility' },
        ]}
      />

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
              <h2 className="text-title-lg font-semibold text-fg">Alumni Stories</h2>
              <Button
                variant="secondary"
                size="small"
                icon={Plus}
                onClick={() =>
                  setDraft({
                    ...draft,
                    testimonials: [
                      ...draft.testimonials,
                      { name: 'New Graduate', role: 'Product Designer', track: 'UI/UX Design', quote: '' },
                    ],
                  })
                }
              >
                Add Story
              </Button>
            </div>
            {draft.testimonials.map((item, idx) => (
              <Card key={idx} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge tone="neutral">Story #{idx + 1}</Badge>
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
