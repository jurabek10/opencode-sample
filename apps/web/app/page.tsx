import Link from 'next/link';

import { buttonVariants } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { cn } from '../lib/utils';

export default function HomePage() {
  return (
    <section className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-3xl">E-Commerce MVP Foundation</CardTitle>
          <CardDescription>
            Full-stack MVP with JWT auth, RBAC roles, catalog pagination, orders, checkout, growth features, and admin operations.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Link href="/products" className={cn(buttonVariants())}>
            Browse products
          </Link>
          <Link href="/admin" className={cn(buttonVariants({ variant: 'outline' }))}>
            Open admin
          </Link>
        </CardContent>
      </Card>
    </section>
  );
}
