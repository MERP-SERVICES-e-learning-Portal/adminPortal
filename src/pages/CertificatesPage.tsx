import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, Search } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function CertificatesPage() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [hashInput, setHashInput] = useState('');
  const [verifiedResult, setVerifiedResult] = useState<{
    valid: boolean;
    learner: string;
    course: string;
    issuedAt: string;
  } | null>(null);

  const { data, isFetching: loading, refetch } = useQuery({
    queryKey: ['certificates', page],
    queryFn: ({ signal }) => backendApi.admin.listCertificates({ page, limit: 20, signal }),
  });
  const certs = data?.items ?? [];

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!hashInput.trim()) return;
    try {
      const res = await backendApi.certificates.verify(hashInput.trim());
      setVerifiedResult(res);
      toast('Certificate hash verified');
    } catch (err) {
      setVerifiedResult(null);
      toast(err instanceof ApiError ? err.message : 'Invalid certificate hash', 'danger');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificates & Cryptographic Verification"
        description="Issued verifiable completion certificates stored securely in the cloud."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} loading={loading}>
            Refresh
          </Button>
        }
      />

      <Card className="space-y-3 p-5">
        <h2 className="text-title-sm font-semibold">Verify Certificate Hash</h2>
        <form onSubmit={(e) => void handleVerify(e)} className="flex flex-wrap gap-3">
          <div className="min-w-[260px] flex-1">
            <TextInput
              label="SHA-256 Verification Hash"
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              placeholder="Paste verification hash..."
            />
          </div>
          <div className="self-end">
            <Button type="submit" icon={Search}>
              Verify
            </Button>
          </div>
        </form>
        {verifiedResult && (
          <div className="flex items-center gap-2 rounded-lg border border-line bg-surface p-3 text-body-sm">
            <CheckCircle2 size={18} className="text-accent-green" />
            <span>
              Valid certificate for <strong>{verifiedResult.learner}</strong> —{' '}
              <em>{verifiedResult.course}</em> ({new Date(verifiedResult.issuedAt).toLocaleDateString()})
            </span>
          </div>
        )}
      </Card>

      {certs.length === 0 && !loading ? (
        <EmptyState
          icon={Award}
          title="No certificates issued yet"
          description="Certificates are automatically issued when learners complete a course."
        />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {certs.map((c) => (
            <div key={c.id} className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
              <div>
                <div className="font-semibold text-fg">{c.enrollment.user.fullName}</div>
                <p className="text-caption text-fg-secondary">
                  {c.enrollment.course.title} · Hash: <code>{c.verificationHash.slice(0, 16)}...</code>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="success">Issued {new Date(c.issuedAt).toLocaleDateString()}</Badge>
              </div>
            </div>
          ))}
        </Card>
      )}

      {data && (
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
