'use client';

import { useEffect, useState } from 'react';

import { AdminGuard } from '../../../components/admin-guard';
import { Alert } from '../../../components/ui/alert';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { LoadingState } from '../../../components/ui/state';
import { ApiError } from '../../../lib/api';
import { fetchAdminUsers } from '../../../lib/admin-api';

type UsersResponse = Awaited<ReturnType<typeof fetchAdminUsers>>;

export default function AdminUsersPage() {
  return (
    <AdminGuard>
      {({ token }) => <UsersContent token={token} />}
    </AdminGuard>
  );
}

const UsersContent = ({ token }: { token: string }) => {
  const [users, setUsers] = useState<UsersResponse['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (cursor?: string) => fetchAdminUsers(token, { limit: 10, cursor });

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await load();
        setUsers(response.data);
        setHasNext(response.pageInfo.hasNext);
        setNextCursor(response.pageInfo.nextCursor);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load users');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  if (loading) return <LoadingState label="Loading users…" />;

  return (
    <section className="space-y-3">
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      <h2 className="text-lg font-medium">Users</h2>
      {users.length === 0 ? <p className="text-sm text-slate-600">No users found.</p> : null}
      <ul className="space-y-2">
        {users.map((user) => (
          <Card key={user.id}>
            <CardContent className="space-y-1 p-3 text-sm">
            <p className="font-medium">{user.email}</p>
            <p>
              {[user.firstName, user.lastName].filter(Boolean).join(' ') || 'No name'} •{' '}
              <Badge variant={user.isActive ? 'success' : 'destructive'}>{user.isActive ? 'active' : 'inactive'}</Badge>
            </p>
            <p className="text-slate-600">Roles: {user.roles.join(', ') || 'none'}</p>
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
                const response = await load(nextCursor);
                setUsers((prev) => [...prev, ...response.data]);
                setHasNext(response.pageInfo.hasNext);
                setNextCursor(response.pageInfo.nextCursor);
              } catch (e) {
                setError(e instanceof ApiError ? e.message : 'Unable to load more users');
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
