import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, Megaphone, Send, Sparkles, Upload } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi, type EmailCampaignItem } from '@/lib/backendApi';
import { ApiError, uploadToPresignedUrl } from '@/lib/http';

const CAMPAIGN_TONE: Record<EmailCampaignItem['status'], 'neutral' | 'warning' | 'success' | 'danger'> = {
  DRAFT: 'neutral',
  SCHEDULED: 'warning',
  SENDING: 'warning',
  SENT: 'success',
  FAILED: 'danger',
};

export default function EmailMarketingPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('<p>Hi {{name}},</p><p>Continue your learning journey with our latest cohort updates.</p>');
  const [audienceType, setAudienceType] = useState<EmailCampaignItem['audienceType']>('ALL_STUDENTS');
  const [selectedIngestionId, setSelectedIngestionId] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const { data: campaignsData, isFetching: campaignsLoading } = useQuery({
    queryKey: ['marketing', 'campaigns', page],
    queryFn: ({ signal }) => backendApi.marketing.listCampaigns({ page, limit: 10, signal }),
  });

  const { data: ingestionsData } = useQuery({
    queryKey: ['marketing', 'ingestions'],
    queryFn: () => backendApi.marketing.listIngestions({ page: 1, limit: 25 }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      backendApi.marketing.createCampaign({
        title: title.trim(),
        subject: subject.trim(),
        bodyHtml,
        audienceType,
        ...(audienceType === 'INGESTED_DOCUMENT' && selectedIngestionId
          ? { audienceConfigJson: { ingestionJobId: selectedIngestionId } }
          : {}),
      }),
    onSuccess: () => {
      setTitle('');
      setSubject('');
      toast('Campaign draft saved');
      void queryClient.invalidateQueries({ queryKey: ['marketing', 'campaigns'] });
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Failed to create campaign', 'danger'),
  });

  const sendMutation = useMutation({
    mutationFn: (id: string) => backendApi.marketing.sendCampaign(id),
    onMutate: (id) => setSendingId(id),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['marketing', 'campaigns'] });
      void modal.response({
        tone: 'success',
        badge: res.status,
        title: 'Campaign Dispatched',
        message: 'Your email campaign has been queued for delivery.',
        details: [
          { label: 'Campaign', value: res.title },
          { label: 'Subject', value: res.subject },
          { label: 'Audience', value: res.audienceType },
          { label: 'Queued / Sent', value: `${res.sentCount} / ${res.totalRecipients}` },
        ],
      });
    },
    onError: (err) =>
      void modal.response({
        tone: 'danger',
        title: 'Campaign Dispatch Failed',
        message: err instanceof ApiError ? err.message : 'Failed to send campaign.',
      }),
    onSettled: () => setSendingId(null),
  });

  const handleSmartDocUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      setUploadPct(0);
      const presigned = await backendApi.storageVault.presign({
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        folderPath: '/marketing-imports',
      });
      await uploadToPresignedUrl(presigned.uploadUrl, file, (pct) => setUploadPct(pct));
      await backendApi.storageVault.confirm(presigned.storageObjectId, file.size);
      const job = await backendApi.marketing.ingestDocument(presigned.storageObjectId);
      toast(`Parsed ${file.name}: extracted ${job.extractedCount} contact email(s)`);
      if (job.id) {
        setAudienceType('INGESTED_DOCUMENT');
        setSelectedIngestionId(job.id);
      }
      void queryClient.invalidateQueries({ queryKey: ['marketing', 'ingestions'] });
      void queryClient.invalidateQueries({ queryKey: ['storage-vault'] });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Document ingestion failed', 'danger');
    } finally {
      setUploadPct(null);
    }
  };

  const campaigns = campaignsData?.items ?? [];
  const ingestions = ingestionsData?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Marketing & Smart Document Ingestion"
        description="Upload PDF, Excel (.xlsx/.xls), Word (.docx), or CSV files to extract contact lists and launch personalized email campaigns."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <FileSpreadsheet size={18} className="text-accent-blue" />
            <h2 className="text-title-sm font-semibold">Smart Document Contact Extractor</h2>
          </div>
          <p className="text-body-sm text-fg-secondary">
            Upload <code>.pdf</code>, <code>.xlsx</code>, <code>.xls</code>, <code>.docx</code>, <code>.csv</code>, or <code>.txt</code> files directly to S3. The backend parses and deduplicates recipient emails automatically.
          </p>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-surface p-6 text-center transition hover:border-accent-blue">
            <Upload size={22} className="text-accent-blue" />
            <span className="text-body-sm font-medium text-fg">
              {uploadPct !== null ? `Uploading & parsing… ${uploadPct}%` : 'Choose PDF, Excel, Word, or CSV file'}
            </span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.xlsx,.xls,.docx,.csv,.txt"
              onChange={(e) => void handleSmartDocUpload(e.target.files?.[0])}
            />
          </label>

          {ingestions.length > 0 && (
            <div className="space-y-2">
              <div className="text-caption font-semibold text-fg-secondary">Recent Parsed Contact Lists</div>
              <div className="divide-y divide-line rounded-lg border border-line">
                {ingestions.slice(0, 5).map((job) => (
                  <div key={job.id} className="flex items-center justify-between gap-2 p-2.5 text-body-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-fg">{job.fileName}</div>
                      <div className="text-caption text-fg-secondary">
                        {job.extractedCount} emails · {new Date(job.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <Badge tone={job.status === 'COMPLETED' ? 'success' : job.status === 'FAILED' ? 'danger' : 'neutral'}>
                      {job.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-accent-blue" />
            <h2 className="text-title-sm font-semibold">Campaign Composer</h2>
          </div>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (title.trim() && subject.trim()) createMutation.mutate();
            }}
            className="space-y-3"
          >
            <TextInput
              label="Campaign Name"
              placeholder="Q1 Cloud Architecture Cohort Invite"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <TextInput
              label="Email Subject"
              placeholder="Reserve your seat in our new Kubernetes track"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <div className="space-y-1">
              <label className="block text-caption font-medium text-fg-secondary">Audience Segment</label>
              <select
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg"
                value={audienceType}
                onChange={(e) => setAudienceType(e.target.value as EmailCampaignItem['audienceType'])}
              >
                <option value="ALL_STUDENTS">All Active Learners</option>
                <option value="AT_RISK_LEARNERS">At-Risk / Inactive Learners</option>
                <option value="INGESTED_DOCUMENT">Parsed Document Contact List</option>
              </select>
            </div>

            {audienceType === 'INGESTED_DOCUMENT' && (
              <div className="space-y-1">
                <label className="block text-caption font-medium text-fg-secondary">Select Parsed Document</label>
                <select
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg"
                  value={selectedIngestionId}
                  onChange={(e) => setSelectedIngestionId(e.target.value)}
                >
                  <option value="">Choose a parsed file…</option>
                  {ingestions
                    .filter((j) => j.status === 'COMPLETED' && j.extractedCount > 0)
                    .map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.fileName} ({j.extractedCount} contacts)
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-caption font-medium text-fg-secondary">
                HTML Body (supports <code>{'{{name}}'}</code> personalization)
              </label>
              <textarea
                rows={4}
                className="w-full rounded-lg border border-line bg-surface p-3 font-mono text-caption text-fg"
                value={bodyHtml}
                onChange={(e) => setBodyHtml(e.target.value)}
              />
            </div>

            <Button type="submit" icon={Megaphone} loading={createMutation.isPending}>
              Save Campaign Draft
            </Button>
          </form>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-title-sm font-semibold">Email Campaigns</h2>
        {campaigns.length === 0 && !campaignsLoading ? (
          <EmptyState
            icon={Megaphone}
            title="No campaigns created yet"
            description="Compose a campaign above or import contacts from a PDF/Excel/Word file to get started."
          />
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {campaigns.map((c) => (
              <div key={c.id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{c.title}</span>
                    <Badge tone={CAMPAIGN_TONE[c.status]}>{c.status}</Badge>
                    <Badge tone="neutral">{c.audienceType}</Badge>
                  </div>
                  <p className="text-caption text-fg-secondary">
                    Subject: {c.subject} · Sent: {c.sentCount}/{c.totalRecipients}
                    {c.sentAt ? ` · Dispatched ${new Date(c.sentAt).toLocaleString()}` : ''}
                  </p>
                </div>
                {c.status === 'DRAFT' && (
                  <Button
                    icon={Send}
                    loading={sendingId === c.id && sendMutation.isPending}
                    onClick={async () => {
                      const ok = await modal.confirm({
                        tone: 'primary',
                        badge: 'Email Dispatch',
                        title: 'Launch Email Campaign?',
                        message: 'This will queue personalized emails to all recipients in the selected audience.',
                        confirmLabel: 'Launch Campaign',
                        details: [
                          { label: 'Campaign', value: c.title },
                          { label: 'Subject', value: c.subject },
                          { label: 'Audience', value: c.audienceType },
                        ],
                      });
                      if (ok) sendMutation.mutate(c.id);
                    }}
                  >
                    Launch Campaign
                  </Button>
                )}
              </div>
            ))}
          </Card>
        )}
        {campaignsData && campaignsData.totalPages > 1 && (
          <PaginationBar
            page={campaignsData.page}
            totalPages={campaignsData.totalPages}
            total={campaignsData.total}
            onPageChange={setPage}
          />
        )}
      </section>
    </div>
  );
}
