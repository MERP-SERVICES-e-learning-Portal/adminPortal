import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, FileCheck2, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useToast } from '@/components/ui';
import { backendApi, type PendingVerificationItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function VerificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState<PendingVerificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PendingVerificationItem | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await backendApi.admin.listPendingVerifications();
      setItems(data);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load pending verifications', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openReview = (item: PendingVerificationItem) => {
    setSelected(item);
    setReason('');
    dialogRef.current?.showModal();
  };

  const closeReview = () => {
    dialogRef.current?.close();
    setSelected(null);
  };

  const submitForApproval = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      await backendApi.admin.requestApproveKyc(selected.id, reason.trim() || undefined);
      toast('KYC approval request sent to Super Admin vetting queue');
      closeReview();
      await load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to submit approval request', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Identity & KYC Verification"
        description="Review learner identity documents from private S3 storage and submit vetted approvals to Super Admin."
        actions={
          <Button variant="secondary" onClick={() => void load()} loading={loading}>
            Refresh queue
          </Button>
        }
      />

      {items.length === 0 && !loading ? (
        <EmptyState
          icon={FileCheck2}
          title="No pending KYC verifications"
          description="All submitted learner identity documents have been reviewed."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between gap-4 p-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-fg">{item.user.fullName}</span>
                  <Badge tone="warning">{item.status}</Badge>
                </div>
                <p className="text-caption text-fg-secondary">{item.user.email}</p>
                <div className="text-body-sm text-fg-secondary">
                  <span className="font-medium text-fg">{item.documentType}</span> · #{item.documentNumber}
                </div>
                <p className="text-caption text-fg-tertiary">
                  Submitted {new Date(item.submittedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button size="small" icon={Eye} onClick={() => openReview(item)}>
                  Inspect document &amp; vet
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="kyc-dialog-title"
        onClose={() => setSelected(null)}
        className="w-full max-w-2xl rounded-xl border border-line bg-canvas p-6 text-fg shadow-overlay backdrop:bg-scrim"
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 id="kyc-dialog-title" className="text-title-md font-semibold">
                  KYC Document Inspection — {selected.user.fullName}
                </h1>
                <p className="text-caption text-fg-secondary">
                  {selected.documentType} · #{selected.documentNumber} (120s presigned S3 URL)
                </p>
              </div>
              <Button variant="ghost" size="small" onClick={closeReview}>
                Close
              </Button>
            </div>

            <div className="overflow-hidden rounded-lg border border-line bg-surface p-3">
              <a
                href={selected.presignedDocumentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-label-md font-medium text-fg-link hover:underline"
              >
                <ShieldAlert size={16} /> Open presigned S3 document in secure tab
              </a>
            </div>

            <TextInput
              label="Vetting note for Super Admin"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Document matches learner profile and is legible."
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={closeReview}>
                Cancel
              </Button>
              <Button onClick={() => void submitForApproval()} loading={submitting}>
                Submit for Super Admin approval
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
