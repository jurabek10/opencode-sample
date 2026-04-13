import Link from 'next/link';
import type { Route } from 'next';
import { ShieldCheck } from 'lucide-react';

import type { ReactNode } from 'react';

import { Badge } from '../../components/ui/badge';
import { buttonVariants } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { cn } from '../../lib/utils';

const links: Array<{ href: Route; label: string }> = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/catalog', label: 'Catalog' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/inventory', label: 'Inventory' },
  { href: '/admin/shipments', label: 'Shipments' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/coupons', label: 'Coupons' },
  { href: '/admin/promotions', label: 'Promotions' },
  { href: '/admin/analytics', label: 'Analytics' },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <ShieldCheck className="size-5" aria-hidden /> Admin dashboard <Badge variant="secondary">Restricted</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <nav className="flex flex-wrap gap-2 text-sm">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
                {link.label}
              </Link>
            ))}
          </nav>
        </CardContent>
      </Card>
      {children}
    </section>
  );
}
