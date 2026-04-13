'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

import { AdminGuard } from '../../../components/admin-guard';
import { Alert } from '../../../components/ui/alert';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { LoadingState } from '../../../components/ui/state';
import { ApiError } from '../../../lib/api';
import { createShipment, fetchOrderDetail, fetchShipmentList } from '../../../lib/admin-api';

type ShipmentListResponse = Awaited<ReturnType<typeof fetchShipmentList>>;
type OrderDetail = Awaited<ReturnType<typeof fetchOrderDetail>>;

type ShipmentItemDraft = {
  orderItemId: string;
  quantity: number;
  selected: boolean;
};

export default function AdminShipmentsPage() {
  return (
    <AdminGuard>
      {({ token }) => <ShipmentsContent token={token} />}
    </AdminGuard>
  );
}

const ShipmentsContent = ({ token }: { token: string }) => {
  const [shipments, setShipments] = useState<ShipmentListResponse['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [orderDetail, setOrderDetail] = useState<OrderDetail | null>(null);
  const [draftItems, setDraftItems] = useState<ShipmentItemDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadShipments = async (cursor?: string) => fetchShipmentList(token, { limit: 10, cursor });

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await loadShipments();
        setShipments(response.data);
        setHasNext(response.pageInfo.hasNext);
        setNextCursor(response.pageInfo.nextCursor);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load shipments');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const fetchOrderForShipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const detail = await fetchOrderDetail(token, orderId);
      setOrderDetail(detail);
      setDraftItems(detail.items.map((item) => ({ orderItemId: item.id, quantity: item.quantity, selected: true })));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load order details');
    }
  };

  const submitCreateShipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const items = draftItems.filter((item) => item.selected).map((item) => ({ orderItemId: item.orderItemId, quantity: item.quantity }));
      const shipment = await createShipment(token, {
        orderId,
        carrier: carrier || undefined,
        trackingNumber: trackingNumber || undefined,
        items,
      });
      setSuccess(`Shipment created: ${shipment.id}`);
      const response = await loadShipments();
      setShipments(response.data);
      setHasNext(response.pageInfo.hasNext);
      setNextCursor(response.pageInfo.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to create shipment');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading shipments…" />;

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-medium">Shipments</h2>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <div className="grid gap-3 md:grid-cols-2">
        <form className="space-y-2 rounded border bg-white p-3" onSubmit={fetchOrderForShipment}>
          <h3 className="font-medium">1) Load order items</h3>
          <div className="space-y-1">
            <Label htmlFor="shipment-order-id">Order ID</Label>
            <Input
              id="shipment-order-id"
              placeholder="Order ID"
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}
            />
          </div>
          <Button type="submit" variant="outline">
            Load order
          </Button>
        </form>

        <form className="space-y-2 rounded border bg-white p-3" onSubmit={submitCreateShipment}>
          <h3 className="font-medium">2) Create shipment</h3>
          <div className="space-y-1">
            <Label htmlFor="shipment-carrier">Carrier</Label>
            <Input
              id="shipment-carrier"
              placeholder="Carrier"
              value={carrier}
              onChange={(event) => setCarrier(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="shipment-tracking-number">Tracking number</Label>
            <Input
              id="shipment-tracking-number"
              placeholder="Tracking number"
              value={trackingNumber}
              onChange={(event) => setTrackingNumber(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={submitting || !draftItems.some((item) => item.selected)}>
            {submitting ? 'Creating…' : 'Create shipment'}
          </Button>
        </form>
      </div>

      {orderDetail ? (
        <section className="space-y-2 rounded border bg-white p-3">
          <h3 className="font-medium">Order {orderDetail.orderNumber} items</h3>
          <ul className="space-y-2 text-sm">
            {orderDetail.items.map((item) => {
              const draft = draftItems.find((row) => row.orderItemId === item.id);
              return (
                <li key={item.id} className="rounded border p-2">
                  <label htmlFor={`shipment-item-selected-${item.id}`} className="inline-flex items-center gap-2">
                    <input
                      id={`shipment-item-selected-${item.id}`}
                      type="checkbox"
                      checked={draft?.selected ?? false}
                      onChange={(event) => {
                        setDraftItems((prev) =>
                          prev.map((row) => (row.orderItemId === item.id ? { ...row, selected: event.target.checked } : row)),
                        );
                      }}
                    />
                    {item.title} ({item.sku})
                  </label>
                  <div className="mt-2 space-y-1">
                    <Label htmlFor={`shipment-item-quantity-${item.id}`} className="text-xs">
                      Quantity
                    </Label>
                    <Input
                      id={`shipment-item-quantity-${item.id}`}
                      value={String(draft?.quantity ?? item.quantity)}
                      onChange={(event) => {
                        const quantity = Number(event.target.value);
                        setDraftItems((prev) => prev.map((row) => (row.orderItemId === item.id ? { ...row, quantity } : row)));
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <ul className="space-y-2">
        {shipments.map((shipment) => (
          <Card key={shipment.id}>
            <CardContent className="p-3 text-sm">
            <p className="font-medium">{shipment.id}</p>
            <p>
              Status: {shipment.status} • Order: {shipment.orderId}
            </p>
            <p>
              Carrier: {shipment.carrier ?? '—'} • Tracking: {shipment.trackingNumber ?? '—'}
            </p>
            <Link href={`/admin/shipments/${shipment.id}`} className="text-blue-700 underline">
              Open details
            </Link>
            </CardContent>
          </Card>
        ))}
      </ul>

      {hasNext && nextCursor ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void (async () => {
              try {
                const response = await loadShipments(nextCursor);
                setShipments((prev) => [...prev, ...response.data]);
                setHasNext(response.pageInfo.hasNext);
                setNextCursor(response.pageInfo.nextCursor);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Unable to load more shipments');
              }
            })();
          }}
        >
          Load more
        </Button>
      ) : null}
    </section>
  );
};
