'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authResponseSchema, loginSchema, registerSchema } from '@repo/validation';

import { apiBaseUrl, setSessionAccessToken } from '../lib/api';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

type AuthMode = 'login' | 'register';

export const AuthForm = ({ mode }: { mode: AuthMode }) => {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (formData: FormData) => {
    setError(null);
    setLoading(true);
    try {
      const email = String(formData.get('email') ?? '');
      const password = String(formData.get('password') ?? '');

      const payloadResult =
        mode === 'register'
          ? registerSchema.safeParse({
              email,
              password,
              firstName: formData.get('firstName') ? String(formData.get('firstName')) : undefined,
              lastName: formData.get('lastName') ? String(formData.get('lastName')) : undefined,
            })
          : loginSchema.safeParse({
              email,
              password,
            });

      if (!payloadResult.success) {
        setError(payloadResult.error.issues[0]?.message ?? 'Validation failed');
        return;
      }

      const response = await fetch(`${apiBaseUrl}/api/v1/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payloadResult.data),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error?.message ?? 'Authentication failed');
        return;
      }

      const parsedResponse = authResponseSchema.safeParse(data);
      if (!parsedResponse.success) {
        setError('Unexpected authentication response');
        return;
      }

      setSessionAccessToken(parsedResponse.data.accessToken);
      router.push('/products');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      className="flex max-w-md flex-col gap-3"
      action={(formData) => {
        void onSubmit(formData);
      }}
    >
      <Label htmlFor="email">
        Email
      </Label>
      <Input id="email" name="email" type="email" required autoComplete="email" />
      {mode === 'register' ? (
        <>
          <Label htmlFor="firstName">
            First name
          </Label>
          <Input id="firstName" name="firstName" type="text" autoComplete="given-name" />
          <Label htmlFor="lastName">
            Last name
          </Label>
          <Input id="lastName" name="lastName" type="text" autoComplete="family-name" />
        </>
      ) : null}
      <Label htmlFor="password">
        Password
      </Label>
      <Input id="password" name="password" type="password" minLength={8} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      <Button disabled={loading} type="submit">
        {loading ? 'Please wait…' : mode === 'login' ? 'Login' : 'Register'}
      </Button>
    </form>
  );
};
