'use client';

import { useEffect, useState } from 'react';

import { AdminGuard } from '../../components/admin-guard';
import { Alert } from '../../components/ui/alert';
import { Card, CardContent } from '../../components/ui/card';
import { LoadingState } from '../../components/ui/state';
import { ApiError } from '../../lib/api';
import { fetchAdminSummary } from '../../lib/admin-api';

type SummaryState = Awaited<ReturnType<typeof fetchAdminSummary>> | null;

export default function AdminPage() {
  return (
    <AdminGuard>
      {({ token }) => <AdminOverviewContent token={token} />}
    </AdminGuard>
  );
}

const AdminOverviewContent = ({ token }: { token: string }) => {
  const [summary, setSummary] = useState<SummaryState>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchAdminSummary(token, { lowStockThreshold: 5 });
        setSummary(data);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load dashboard summary');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  if (loading) return <LoadingState label="Loading summary…" />;
  if (error) return <Alert variant="destructive">{error}</Alert>;
  if (!summary) return <Alert>No summary data found.</Alert>;

  const cards = [
    { label: 'Users', value: summary.usersCount },
    { label: 'Products', value: summary.productsCount },
    { label: 'Orders', value: summary.ordersCount },
    { label: 'Shipments', value: summary.shipmentsCount },
    { label: 'Inventory Items', value: summary.inventoryItemsCount },
    { label: 'Low Stock (≤5)', value: summary.lowStockCount },
  ];

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardContent className="p-4">
          <p className="text-sm text-slate-600">{card.label}</p>
          <p className="text-2xl font-semibold">{card.value}</p>
          </CardContent>
        </Card>
      ))}
    </section>
  );
};
