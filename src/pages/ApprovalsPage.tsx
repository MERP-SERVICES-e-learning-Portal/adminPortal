import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useToast } from '@/components/ui';
import { backendApi, type ApprovalRequestItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';
import { useAuth } from '@/store/AuthContext';

export default function ApprovalsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [active, setActive] = useState<{ item: ApprovalRequestItem; decision: 'APPROVE' | 'REJECT' } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);

  const { data: approvals = [], isFetching, refetch } = useQuery({
    queryKey: ['approvals'],
    queryFn: () => backendApi.superAdmin.listPendingApprovals(),
  });

  const decideMutation = useMutation({
    mutationFn: (vars: { id: string; decision: 'APPROVE' | 'REJECT'; note?: string }) =>
      backendApi.superAdmin.decideApproval(vars.id, vars.decision, vars.note),
    onSuccess: (_data, vars) => {
      toast(`Request ${vars.decision === 'APPROVE' ? 'approved & executed' : 'rejected'}`);
      dialogRef.current?.close();
      setActive(null);
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'Decision failed', 'danger');
    },
  });

  const openDecision = (item: ApprovalRequestItem, decision: 'APPROVE' | 'REJECT') => {
    setActive({ item, decision });
    setDecisionNote('');
    dialogRef.current?.showModal();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Admin Vetting Queue"
        description="Four-Eyes Maker-Checker governance: vet Admin actions before they affect learners."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
            Refresh
          </Button>
        }
      />

      {approvals.length === 0 && !isFetching ? (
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
              <Button
                onClick={() =>
                  decideMutation.mutate({
                    id: active.item.id,
                    decision: active.decision,
                    note: decisionNote.trim() || undefined,
                  })
                }
                loading={decideMutation.isPending}
              >
                Confirm {active.decision}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
