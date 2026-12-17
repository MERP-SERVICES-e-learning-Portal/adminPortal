import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FileCheck2, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useToast } from '@/components/ui';
import { backendApi, type PendingVerificationItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function VerificationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<PendingVerificationItem | null>(null);
  const [reason, setReason] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);

  const { data: items = [], isFetching, refetch } = useQuery({
    queryKey: ['verifications'],
    queryFn: () => backendApi.admin.listPendingVerifications(),
  });

  const submitMutation = useMutation({
    mutationFn: (vars: { id: string; reason?: string }) =>
      backendApi.admin.requestApproveKyc(vars.id, vars.reason),
    onSuccess: () => {
      toast('KYC approval request sent to Super Admin vetting queue');
      dialogRef.current?.close();
      setSelected(null);
      void queryClient.invalidateQueries({ queryKey: ['verifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'Failed to submit approval request', 'danger');
    },
  });

  const openReview = (item: PendingVerificationItem) => {
    setSelected(item);
    setReason('');
    dialogRef.current?.showModal();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Identity & KYC Verification"
        description="Review learner identity documents from private S3 storage and submit vetted approvals to Super Admin."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
            Refresh queue
          </Button>
        }
      />

      {items.length === 0 && !isFetching ? (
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
              <Button variant="ghost" size="small" onClick={() => dialogRef.current?.close()}>
                Close
              </Button>
            </div>

            <div className="overflow-hidden rounded-lg border border-line bg-surface p-3">
              {/^https?:\/\//i.test(selected.presignedDocumentUrl) ? (
                <a
                  href={selected.presignedDocumentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-label-md font-medium text-fg-link hover:underline"
                >
                  <ShieldAlert size={16} /> Open presigned S3 document in secure tab
                </a>
              ) : (
                <span className="text-caption text-fg-danger">Blocked unsafe document URL</span>
              )}
            </div>

            <TextInput
              label="Vetting note for Super Admin"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Document matches learner profile and is legible."
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => dialogRef.current?.close()}>
                Cancel
              </Button>
              <Button
                onClick={() => submitMutation.mutate({ id: selected.id, reason: reason.trim() || undefined })}
                loading={submitMutation.isPending}
              >
                Submit for Super Admin approval
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
