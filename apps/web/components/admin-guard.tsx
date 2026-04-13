'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { ApiError, getSessionAccessToken, isAuthError } from '../lib/api';
import { fetchMe } from '../lib/admin-api';
import { Alert } from './ui/alert';
import { LoadingState } from './ui/state';

type AdminGuardRenderArgs = {
  token: string;
  roles: string[];
};

export const AdminGuard = ({ children }: { children: (args: AdminGuardRenderArgs) => ReactNode }) => {
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const me = await fetchMe('');
        const allowed = me.roles.includes('admin') || me.roles.includes('manager');
        if (!allowed) {
          setError('You are authenticated but do not have admin/manager role.');
          return;
        }

        const currentToken = getSessionAccessToken();
        setToken(currentToken);
        setRoles(me.roles);
      } catch (e) {
        if (isAuthError(e)) {
          setError('Please login to access admin pages.');
          return;
        }
        setError(e instanceof ApiError ? e.message : 'Unable to load your profile');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingState label="Loading admin access…" />;
  if (!token || error) return <Alert variant="warning">{error ?? 'Unauthorized'}</Alert>;

  return children({ token, roles });
};
