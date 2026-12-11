import { Compass } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md items-center px-4">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you’re looking for doesn’t exist or has moved."
        action={<Button to="/">Go to dashboard</Button>}
      />
    </div>
  );
}
