import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useToast } from '@/components/ui';
import { backendApi, type ApprovalRequestItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';
import { useAuth } from '@/store/AuthContext';

export default function ApprovalsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [approvals, setApprovals] = useState<ApprovalRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<{ item: ApprovalRequestItem; decision: 'APPROVE' | 'REJECT' } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setApprovals(await backendApi.superAdmin.listPendingApprovals());
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load approvals', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDecision = (item: ApprovalRequestItem, decision: 'APPROVE' | 'REJECT') => {
    setActive({ item, decision });
    setDecisionNote('');
    dialogRef.current?.showModal();
  };

  const submitDecision = async () => {
    if (!active) return;
    setSubmitting(true);
    try {
      await backendApi.superAdmin.decideApproval(
        active.item.id,
        active.decision,
        decisionNote.trim() || undefined,
      );
      toast(`Request ${active.decision === 'APPROVE' ? 'approved & executed' : 'rejected'}`);
      dialogRef.current?.close();
      setActive(null);
      await load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Decision failed', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Admin Vetting Queue"
        description="Four-Eyes Maker-Checker governance: vet Admin actions before they affect learners."
        actions={
          <Button variant="secondary" onClick={() => void load()} loading={loading}>
            Refresh
          </Button>
        }
      />

      {approvals.length === 0 && !loading ? (
        <EmptyState
          icon={ShieldCheck}
          title="No pending approvals"
          description="All Admin-submitted actions have been vetted."
        />
      ) : (
        <div className="space-y-3">
          {approvals.map((item) => {
            const isSelfMaker = user?.id === item.makerId;
            return (
              <Card key={item.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">{item.actionType}</Badge>
                    <span className="text-caption text-fg-tertiary">
                      Target: <code>{item.targetResourceId}</code>
                    </span>
                  </div>
                  <p className="text-body-md text-fg">
                    Maker: <span className="font-medium">{item.maker?.fullName || item.makerId}</span>
                    {item.reason ? ` — "${item.reason}"` : ''}
                  </p>
                  <p className="text-caption text-fg-tertiary">
                    Requested {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="small"
                    variant="ghost"
                    icon={XCircle}
                    disabled={isSelfMaker}
                    onClick={() => openDecision(item, 'REJECT')}
                  >
                    Reject
                  </Button>
                  <Button
                    size="small"
                    icon={CheckCircle2}
                    disabled={isSelfMaker}
                    title={isSelfMaker ? 'Segregation of duties: Maker cannot approve own request' : undefined}
                    onClick={() => openDecision(item, 'APPROVE')}
                  >
                    Approve &amp; execute
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="decision-dialog-title"
        onClose={() => setActive(null)}
        className="w-full max-w-lg rounded-xl border border-line bg-canvas p-6 text-fg shadow-overlay backdrop:bg-scrim"
      >
        {active && (
          <div className="space-y-4">
            <h1 id="decision-dialog-title" className="text-title-md font-semibold">
              {active.decision === 'APPROVE' ? 'Approve & Execute Action' : 'Reject Request'}
            </h1>
            <p className="text-body-sm text-fg-secondary">
              Action: <strong>{active.item.actionType}</strong> · Target: <code>{active.item.targetResourceId}</code>
            </p>
            <TextInput
              label="Decision note"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="Optional governance note for audit log"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => dialogRef.current?.close()}>
                Cancel
              </Button>
              <Button onClick={() => void submitDecision()} loading={submitting}>
                Confirm {active.decision}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
