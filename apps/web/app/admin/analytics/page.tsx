'use client';

import { useEffect, useState } from 'react';

import { AdminGuard } from '../../../components/admin-guard';
import { Alert } from '../../../components/ui/alert';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { LoadingState } from '../../../components/ui/state';
import { ApiError } from '../../../lib/api';
import { fetchAnalyticsEvents } from '../../../lib/admin-api';

type AnalyticsState = Awaited<ReturnType<typeof fetchAnalyticsEvents>>;

export default function AdminAnalyticsPage() {
  return (
    <AdminGuard>
      {({ token }) => <AdminAnalyticsContent token={token} />}
    </AdminGuard>
  );
}

const AdminAnalyticsContent = ({ token }: { token: string }) => {
  const [events, setEvents] = useState<AnalyticsState['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = async (cursor?: string) => fetchAnalyticsEvents(token, { limit: 20, cursor });

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await loadEvents();
        setEvents(response.data);
        setHasNext(response.pageInfo.hasNext);
        setNextCursor(response.pageInfo.nextCursor);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load analytics events');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-medium">Analytics events</h2>
      <p className="text-xs text-amber-700">
        Event feed is in-memory only for this thin slice (resets on API restart, retained up to latest 500 events).
      </p>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {loading ? <LoadingState label="Loading events…" /> : null}
      {!loading && events.length === 0 ? <p className="text-sm text-slate-600">No events captured yet.</p> : null}

      <ul className="space-y-2">
        {events.map((event) => (
          <Card key={event.id}>
            <CardContent className="p-3 text-sm">
            <p className="font-medium">{event.event}</p>
            <p className="text-xs text-slate-500">{event.timestamp.toLocaleString()}</p>
            <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(event.payload, null, 2)}</pre>
            </CardContent>
          </Card>
        ))}
      </ul>

      {hasNext && nextCursor ? (
        <Button
          type="button"
          disabled={loadingMore}
          variant="outline"
          onClick={() => {
            if (!nextCursor) return;
            void (async () => {
              setLoadingMore(true);
              setError(null);
              try {
                const response = await loadEvents(nextCursor);
                setEvents((previous) => [...previous, ...response.data]);
                setHasNext(response.pageInfo.hasNext);
                setNextCursor(response.pageInfo.nextCursor);
              } catch (e) {
                setError(e instanceof ApiError ? e.message : 'Unable to load more events');
              } finally {
                setLoadingMore(false);
              }
            })();
          }}
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </Button>
      ) : null}
    </section>
  );
};
