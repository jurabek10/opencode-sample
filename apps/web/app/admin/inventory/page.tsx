'use client';

import { FormEvent, useEffect, useState } from 'react';

import { AdminGuard } from '../../../components/admin-guard';
import { Alert } from '../../../components/ui/alert';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select } from '../../../components/ui/select';
import { LoadingState } from '../../../components/ui/state';
import { ApiError } from '../../../lib/api';
import { adjustInventoryStock, fetchAdminInventoryItems, fetchWarehouses, setInventoryStock } from '../../../lib/admin-api';

type InventoryResponse = Awaited<ReturnType<typeof fetchAdminInventoryItems>>;
type WarehousesResponse = Awaited<ReturnType<typeof fetchWarehouses>>;

export default function AdminInventoryPage() {
  return (
    <AdminGuard>
      {({ token }) => <InventoryContent token={token} />}
    </AdminGuard>
  );
}

const InventoryContent = ({ token }: { token: string }) => {
  const [items, setItems] = useState<InventoryResponse['data']>([]);
  const [warehouses, setWarehouses] = useState<WarehousesResponse['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [variantId, setVariantId] = useState('');
  const [setAvailableQty, setSetAvailableQty] = useState('0');
  const [setReservedQty, setSetReservedQty] = useState('0');
  const [adjustDelta, setAdjustDelta] = useState('1');
  const [adjustReason, setAdjustReason] = useState('manual_adjustment');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadItems = async (cursor?: string) =>
    fetchAdminInventoryItems(token, {
      limit: 10,
      cursor,
      warehouseId: selectedWarehouseId || undefined,
    });

  const loadFirstPage = async () => {
    const [itemsResponse, warehousesResponse] = await Promise.all([loadItems(), fetchWarehouses(token)]);
    setItems(itemsResponse.data);
    setHasNext(itemsResponse.pageInfo.hasNext);
    setNextCursor(itemsResponse.pageInfo.nextCursor);
    setWarehouses(warehousesResponse.data);
    if (!selectedWarehouseId && warehousesResponse.data[0]) {
      setSelectedWarehouseId(warehousesResponse.data[0].id);
    }
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadFirstPage();
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load inventory data');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  useEffect(() => {
    if (!selectedWarehouseId) return;
    void (async () => {
      setError(null);
      try {
        const response = await loadItems();
        setItems(response.data);
        setHasNext(response.pageInfo.hasNext);
        setNextCursor(response.pageInfo.nextCursor);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to filter inventory items');
      }
    })();
  }, [selectedWarehouseId]);

  const submitSetStock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedWarehouseId) {
      setError('Select a warehouse first');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await setInventoryStock(token, {
        warehouseId: selectedWarehouseId,
        variantId,
        availableQuantity: Number(setAvailableQty),
        reservedQuantity: Number(setReservedQty),
        reason: 'manual_set',
      });
      setSuccess('Stock set successfully.');
      const response = await loadItems();
      setItems(response.data);
      setHasNext(response.pageInfo.hasNext);
      setNextCursor(response.pageInfo.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to set stock');
    } finally {
      setSubmitting(false);
    }
  };

  const submitAdjustStock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedWarehouseId) {
      setError('Select a warehouse first');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await adjustInventoryStock(token, {
        warehouseId: selectedWarehouseId,
        variantId,
        quantityDelta: Number(adjustDelta),
        reason: adjustReason,
      });
      setSuccess('Stock adjusted successfully.');
      const response = await loadItems();
      setItems(response.data);
      setHasNext(response.pageInfo.hasNext);
      setNextCursor(response.pageInfo.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to adjust stock');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading inventory…" />;

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-medium">Inventory overview</h2>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <div className="flex max-w-sm flex-col gap-1 text-sm">
        <Label htmlFor="inventory-warehouse">Warehouse</Label>
        <Select id="inventory-warehouse" value={selectedWarehouseId} onChange={(event) => setSelectedWarehouseId(event.target.value)}>
          <option value="">All warehouses</option>
          {warehouses.map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.code} — {warehouse.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <form className="space-y-2 rounded border bg-white p-3" onSubmit={submitSetStock}>
          <h3 className="font-medium">Set stock</h3>
          <div className="space-y-1">
            <Label htmlFor="set-stock-variant-id">Variant ID</Label>
            <Input
              id="set-stock-variant-id"
              placeholder="Variant ID"
              value={variantId}
              onChange={(event) => setVariantId(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="set-stock-available-qty">Available quantity</Label>
            <Input
              id="set-stock-available-qty"
              placeholder="Available quantity"
              value={setAvailableQty}
              onChange={(event) => setSetAvailableQty(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="set-stock-reserved-qty">Reserved quantity</Label>
            <Input
              id="set-stock-reserved-qty"
              placeholder="Reserved quantity"
              value={setReservedQty}
              onChange={(event) => setSetReservedQty(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Set stock'}
          </Button>
        </form>

        <form className="space-y-2 rounded border bg-white p-3" onSubmit={submitAdjustStock}>
          <h3 className="font-medium">Adjust stock</h3>
          <div className="space-y-1">
            <Label htmlFor="adjust-stock-variant-id">Variant ID</Label>
            <Input
              id="adjust-stock-variant-id"
              placeholder="Variant ID"
              value={variantId}
              onChange={(event) => setVariantId(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="adjust-stock-delta">Quantity delta</Label>
            <Input
              id="adjust-stock-delta"
              placeholder="Quantity delta (e.g. -2, 5)"
              value={adjustDelta}
              onChange={(event) => setAdjustDelta(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="adjust-stock-reason">Reason</Label>
            <Input
              id="adjust-stock-reason"
              placeholder="Reason"
              value={adjustReason}
              onChange={(event) => setAdjustReason(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Adjust stock'}
          </Button>
        </form>
      </div>

      <ul className="space-y-2">
        {items.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-3 text-sm">
            <p className="font-medium">SKU: {item.variantSku}</p>
            <p>Warehouse: {item.warehouseCode}</p>
            <p>
              Available: {item.availableQuantity} • Reserved: {item.reservedQuantity}
            </p>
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
                const response = await loadItems(nextCursor);
                setItems((prev) => [...prev, ...response.data]);
                setHasNext(response.pageInfo.hasNext);
                setNextCursor(response.pageInfo.nextCursor);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Unable to load more inventory items');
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
