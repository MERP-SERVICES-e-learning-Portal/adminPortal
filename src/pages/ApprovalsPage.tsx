import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { Badge, Button, Card, Dialog, EmptyState, PageHeader, TextInput, useModal } from '@/components/ui';
import { backendApi, type ApprovalRequestItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';
import { useAuth } from '@/store/AuthContext';

export default function ApprovalsPage() {
  const { user } = useAuth();
  const modal = useModal();
  const queryClient = useQueryClient();
  const [active, setActive] = useState<{ item: ApprovalRequestItem; decision: 'APPROVE' | 'REJECT' } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');

  const { data: approvals = [], isFetching, refetch } = useQuery({
    queryKey: ['approvals'],
    queryFn: () => backendApi.superAdmin.listPendingApprovals(),
  });

  const decideMutation = useMutation({
    mutationFn: (vars: { id: string; decision: 'APPROVE' | 'REJECT'; note?: string }) =>
      backendApi.superAdmin.decideApproval(vars.id, vars.decision, vars.note),
    onSuccess: (_data, vars) => {
      const target = active?.item;
      setActive(null);
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
      void modal.response({
        tone: vars.decision === 'APPROVE' ? 'success' : 'info',
        badge: vars.decision,
        title: vars.decision === 'APPROVE' ? 'Request Approved & Executed' : 'Request Rejected',
        message:
          vars.decision === 'APPROVE'
            ? 'The maker-checker action has been approved and executed.'
            : 'The request has been rejected and logged in the audit trail.',
        details: target
          ? [
              { label: 'Action', value: target.actionType },
              { label: 'Target ID', value: target.targetResourceId, mono: true },
            ]
          : undefined,
      });
    },
    onError: (err) => {
      void modal.response({
        tone: 'danger',
        title: 'Governance Decision Failed',
        message: err instanceof ApiError ? err.message : 'Decision failed.',
      });
    },
  });

  const openDecision = (item: ApprovalRequestItem, decision: 'APPROVE' | 'REJECT') => {
    setActive({ item, decision });
    setDecisionNote('');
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

      <Dialog
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.decision === 'APPROVE' ? 'Approve & Execute Action' : 'Reject Request'}
        size="md"
        footer={
          active && (
            <>
              <Button variant="ghost" onClick={() => setActive(null)}>
                Cancel
              </Button>
              <Button
                variant={active.decision === 'REJECT' ? 'danger' : 'primary'}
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
            </>
          )
        }
      >
        {active && (
          <div className="space-y-4">
            <p className="text-body-sm text-fg-secondary">
              Action: <strong>{active.item.actionType}</strong> · Target:{' '}
              <code className="mono-id">{active.item.targetResourceId}</code>
            </p>
            <TextInput
              label="Decision note"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="Optional governance note for audit log"
            />
          </div>
        )}
      </Dialog>
    </div>
  );
}
