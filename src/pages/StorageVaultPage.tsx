import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FolderKanban, Sparkles, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi } from '@/lib/backendApi';
import { ApiError, uploadToPresignedUrl } from '@/lib/http';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(1)} ${units[i]}`;
}

export default function StorageVaultPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [folder, setFolder] = useState('/');
  const [q, setQ] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [ingestingId, setIngestingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['storage-vault', page, folder, q],
    queryFn: ({ signal }) =>
      backendApi.storageVault.list({
        page,
        limit: 20,
        folder: folder.trim() || undefined,
        q: q.trim() || undefined,
        signal,
      }),
  });

  const ingestMutation = useMutation({
    mutationFn: (id: string) => backendApi.marketing.ingestDocument(id),
    onMutate: (id) => setIngestingId(id),
    onSuccess: (job) => {
      toast(`Extracted ${job.extractedCount} contact email(s) into Email Marketing`);
      void queryClient.invalidateQueries({ queryKey: ['marketing', 'ingestions'] });
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Failed to parse document', 'danger'),
    onSettled: () => setIngestingId(null),
  });

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      setUploadPct(0);
      const presigned = await backendApi.storageVault.presign({
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        folderPath: folder.trim() || '/',
      });
      await uploadToPresignedUrl(presigned.uploadUrl, file, (pct) => setUploadPct(pct));
      await backendApi.storageVault.confirm(presigned.storageObjectId, file.size);
      toast(`Uploaded ${file.name} to S3 Document Vault`);
      void refetch();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Upload failed', 'danger');
    } finally {
      setUploadPct(null);
    }
  };

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="S3 Document & File Storage Vault"
        description="Upload, organize, download, and parse PDF, Excel, Word, and media documents stored in private S3 buckets."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">Used: {formatBytes(data?.totalBytesUsed ?? 0)}</Badge>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent-blue px-4 py-2 text-body-sm font-medium text-white">
              <Upload size={16} />
              <span>{uploadPct !== null ? `Uploading ${uploadPct}%` : 'Upload Document'}</span>
              <input type="file" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0])} />
            </label>
          </div>
        }
      />

      <div className="flex flex-wrap gap-3">
        <div className="w-48">
          <TextInput
            label="Folder Path"
            value={folder}
            onChange={(e) => {
              setFolder(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[240px] flex-1">
          <TextInput
            label="Search Files"
            placeholder="Search by filename..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {items.length === 0 && !isFetching ? (
        <EmptyState
          icon={FolderKanban}
          title="No documents in this folder"
          description="Upload PDFs, spreadsheets, Word docs, or assets directly to S3."
        />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((doc) => (
            <div key={doc.id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold text-fg">
                    {doc.displayName || doc.objectKey.split('/').pop()}
                  </span>
                  <Badge tone="neutral">{doc.folderPath}</Badge>
                  <Badge tone={doc.scanStatus === 'CLEAN' ? 'success' : 'neutral'}>{doc.scanStatus}</Badge>
                </div>
                <p className="text-caption text-fg-secondary">
                  {doc.mimeType} · {formatBytes(doc.sizeBytes)} · Uploaded {new Date(doc.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  icon={Sparkles}
                  loading={ingestingId === doc.id && ingestMutation.isPending}
                  onClick={() => ingestMutation.mutate(doc.id)}
                >
                  Parse Contacts
                </Button>
                <Button
                  variant="secondary"
                  icon={Download}
                  onClick={() =>
                    void backendApi.storageVault
                      .getDownloadUrl(doc.id)
                      .then((res) => window.open(res.url, '_blank', 'noopener,noreferrer'))
                      .catch((err) =>
                        toast(err instanceof ApiError ? err.message : 'Download failed', 'danger'),
                      )
                  }
                >
                  Download
                </Button>
                <Button
                  variant="secondary"
                  icon={Trash2}
                  loading={deletingId === doc.id}
                  onClick={async () => {
                    const ok = await modal.confirm({
                      tone: 'danger',
                      badge: 'Destructive Action',
                      title: 'Delete Document?',
                      message: 'This will permanently delete the file from Document Storage.',
                      confirmLabel: 'Delete File',
                      details: [
                        { label: 'File', value: doc.displayName || doc.objectKey.split('/').pop() || doc.id },
                        { label: 'Size', value: formatBytes(doc.sizeBytes) },
                      ],
                    });
                    if (!ok) return;
                    setDeletingId(doc.id);
                    try {
                      await backendApi.storageVault.remove(doc.id);
                      toast('Document deleted');
                      void refetch();
                    } catch (err) {
                      void modal.response({
                        tone: 'danger',
                        title: 'Delete Failed',
                        message: err instanceof ApiError ? err.message : 'Unable to delete document.',
                      });
                    } finally {
                      setDeletingId(null);
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {data && data.totalPages > 1 && (
        <PaginationBar
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
