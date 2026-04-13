import './globals.css';
import Link from 'next/link';
import type { Route } from 'next';
import { ShoppingCart } from 'lucide-react';

import type { ReactNode } from 'react';

import { Badge } from '../components/ui/badge';
import { buttonVariants } from '../components/ui/button';
import { cn } from '../lib/utils';

export default function RootLayout({ children }: { children: ReactNode }) {
  const links: Array<{ href: Route; label: string }> = [
    { href: '/', label: 'Home' },
    { href: '/products', label: 'Products' },
    { href: '/cart', label: 'Cart' },
    { href: '/checkout', label: 'Checkout' },
    { href: '/wishlist', label: 'Wishlist' },
    { href: '/account/orders', label: 'My orders' },
    { href: '/login', label: 'Login' },
    { href: '/register', label: 'Register' },
    { href: '/admin', label: 'Admin' },
  ];

  return (
    <html lang="en">
      <body className="text-[var(--foreground)] antialiased">
        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-white/85 backdrop-blur">
          <nav className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="inline-flex items-center gap-2 font-semibold text-slate-900">
              <ShoppingCart className="size-4" aria-hidden />
              OpenCommerce
              <Badge variant="secondary">MVP</Badge>
            </Link>
            <div className="flex flex-wrap items-center gap-1.5">
              {links.map((link) => (
                <Link key={link.href} href={link.href} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'h-8')}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
