'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { shipmentIdParamSchema, shipmentStatusSchema } from '@repo/validation';
import { useParams } from 'next/navigation';

import { AdminGuard } from '../../../../components/admin-guard';
import { Alert } from '../../../../components/ui/alert';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../../components/ui/card';
import { Input } from '../../../../components/ui/input';
import { Select } from '../../../../components/ui/select';
import { LoadingState } from '../../../../components/ui/state';
import { ApiError } from '../../../../lib/api';
import { createTrackingEvent, fetchShipmentDetail, updateTrackingEvent } from '../../../../lib/admin-api';

type ShipmentDetail = Awaited<ReturnType<typeof fetchShipmentDetail>>;

export default function AdminShipmentDetailPage() {
  const rawParams = useParams();
  const parsed = useMemo(() => shipmentIdParamSchema.safeParse({ id: rawParams.id }), [rawParams.id]);
  const shipmentId = parsed.success ? parsed.data.id : null;

  return (
    <AdminGuard>
      {({ token }) =>
        shipmentId ? <ShipmentDetailContent token={token} shipmentId={shipmentId} /> : <Alert variant="destructive">Invalid shipment ID.</Alert>
      }
    </AdminGuard>
  );
}

const ShipmentDetailContent = ({ token, shipmentId }: { token: string; shipmentId: string }) => {
  const [shipment, setShipment] = useState<ShipmentDetail | null>(null);
  const [newStatus, setNewStatus] = useState<'pending' | 'label_created' | 'in_transit' | 'delivered' | 'failed'>('in_transit');
  const [newLocation, setNewLocation] = useState('');
  const [newNote, setNewNote] = useState('');
  const [updateEventId, setUpdateEventId] = useState('');
  const [updateStatus, setUpdateStatus] = useState('');
  const [updateLocation, setUpdateLocation] = useState('');
  const [updateNote, setUpdateNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadDetail = async () => {
    const detail = await fetchShipmentDetail(token, shipmentId);
    setShipment(detail);
    if (!updateEventId && detail.trackingEvents[0]) {
      setUpdateEventId(detail.trackingEvents[0].id);
    }
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadDetail();
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load shipment details');
      } finally {
        setLoading(false);
      }
    })();
  }, [token, shipmentId]);

  const submitCreateEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await createTrackingEvent(token, shipmentId, {
        status: newStatus,
        location: newLocation || undefined,
        note: newNote || undefined,
      });
      await loadDetail();
      setSuccess('Tracking event added.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to add tracking event');
    } finally {
      setSubmitting(false);
    }
  };

  const submitUpdateEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const payload: Record<string, unknown> = {};
      if (updateStatus) {
        payload.status = shipmentStatusSchema.parse(updateStatus);
      }
      if (updateLocation) {
        payload.location = updateLocation;
      }
      if (updateNote) {
        payload.note = updateNote;
      }
      await updateTrackingEvent(token, shipmentId, updateEventId, payload);
      await loadDetail();
      setSuccess('Tracking event updated.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update tracking event');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading shipment detail…" />;
  if (!shipment) return <Alert>Shipment not found.</Alert>;

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-medium">Shipment {shipment.id}</h2>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <Card>
      <CardContent className="p-3 text-sm">
        <p>Order: {shipment.orderId}</p>
        <p>Status: {shipment.status}</p>
        <p>
          Carrier: {shipment.carrier ?? '—'} • Tracking: {shipment.trackingNumber ?? '—'}
        </p>
      </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Shipment items</CardTitle>
        </CardHeader>
        <CardContent>
        <ul className="space-y-1 text-sm">
          {shipment.items.map((item) => (
            <li key={item.id}>
              OrderItem: {item.orderItemId ?? 'n/a'} • Qty: {item.quantity}
            </li>
          ))}
        </ul>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <form className="space-y-2 rounded border bg-white p-3" onSubmit={submitCreateEvent}>
          <h3 className="font-medium">Add tracking event</h3>
          <Select value={newStatus} onChange={(event) => setNewStatus(shipmentStatusSchema.parse(event.target.value))}>
            {shipmentStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </Select>
          <Input placeholder="Location" value={newLocation} onChange={(event) => setNewLocation(event.target.value)} />
          <Input placeholder="Note" value={newNote} onChange={(event) => setNewNote(event.target.value)} />
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Add event'}
          </Button>
        </form>

        <form className="space-y-2 rounded border bg-white p-3" onSubmit={submitUpdateEvent}>
          <h3 className="font-medium">Update tracking event</h3>
          <Select value={updateEventId} onChange={(event) => setUpdateEventId(event.target.value)}>
            {shipment.trackingEvents.map((trackingEvent) => (
              <option key={trackingEvent.id} value={trackingEvent.id}>
                {trackingEvent.id} ({trackingEvent.status})
              </option>
            ))}
          </Select>
          <Input placeholder="Status (optional)" value={updateStatus} onChange={(event) => setUpdateStatus(event.target.value)} />
          <Input placeholder="Location (optional)" value={updateLocation} onChange={(event) => setUpdateLocation(event.target.value)} />
          <Input placeholder="Note (optional)" value={updateNote} onChange={(event) => setUpdateNote(event.target.value)} />
          <Button type="submit" disabled={submitting || !updateEventId}>
            {submitting ? 'Saving…' : 'Update event'}
          </Button>
        </form>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Tracking events</CardTitle>
        </CardHeader>
        <CardContent>
        <ul className="space-y-2 text-sm">
          {shipment.trackingEvents.map((event) => (
            <li key={event.id} className="rounded border p-2">
              <p>
                {event.status} @ {event.eventTime.toLocaleString()}
              </p>
              <p>
                {event.location ?? 'No location'} • {event.note ?? 'No note'}
              </p>
            </li>
          ))}
        </ul>
        </CardContent>
      </Card>
    </section>
  );
};
