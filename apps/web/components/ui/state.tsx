import type { ReactNode } from 'react';

import { Card, CardContent } from './card';
import { Skeleton } from './skeleton';

export const LoadingState = ({ label }: { label: string }) => (
  <Card>
    <CardContent className="space-y-3 p-6">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-full" />
      <p className="text-sm text-[var(--muted-foreground)]">{label}</p>
    </CardContent>
  </Card>
);

export const EmptyState = ({ title, description, action }: { title: string; description: string; action?: ReactNode }) => (
  <Card>
    <CardContent className="space-y-2 p-6 text-center">
      <p className="font-medium">{title}</p>
      <p className="text-sm text-[var(--muted-foreground)]">{description}</p>
      {action}
    </CardContent>
  </Card>
);
