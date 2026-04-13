'use client';

import { productReviewsResponseSchema, reviewCreateSchema, reviewVoteResponseSchema, reviewVoteSchema } from '@repo/validation';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { authedApiFetch, apiFetch, isAuthError } from '../lib/api';
import { Alert } from './ui/alert';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

type ProductReviewsResponse = z.infer<typeof productReviewsResponseSchema>;

export const ProductReviewsSection = ({ productId }: { productId: string }) => {
  const [reviews, setReviews] = useState<ProductReviewsResponse['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  const loadReviews = async (cursor?: string) => {
    const query = new URLSearchParams({ limit: '5' });
    if (cursor) {
      query.set('cursor', cursor);
    }

    const response = await apiFetch<unknown>(`/api/v1/reviews/products/${productId}?${query.toString()}`);
    return productReviewsResponseSchema.parse(response);
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await loadReviews();
        setReviews(response.data);
        setHasNext(response.pageInfo.hasNext);
        setNextCursor(response.pageInfo.nextCursor);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to load reviews');
      } finally {
        setLoading(false);
      }
    })();
  }, [productId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Reviews</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      {voteError ? <Alert variant="destructive">{voteError}</Alert> : null}

      {loading ? <p className="text-sm text-slate-600">Loading reviews…</p> : null}
      {!loading && reviews.length === 0 ? <p className="text-sm text-slate-600">No approved reviews yet.</p> : null}

      <ul className="space-y-2">
        {reviews.map((review) => (
          <li key={review.id} className="rounded border p-3 text-sm">
            <p className="font-medium">{review.title ?? `Rating ${review.rating}/5`}</p>
            <Badge variant="secondary" className="mt-1">Rating {review.rating}/5</Badge>
            {review.body ? <p className="mt-1 text-slate-700">{review.body}</p> : null}
            <p className="mt-1 text-xs text-slate-500">
              Helpful votes: {review.helpfulVotesCount} / {review.totalVotesCount}
            </p>
            <div className="mt-2 flex gap-2">
              {[
                { label: 'Helpful', vote: 1 },
                { label: 'Not helpful', vote: -1 },
              ].map((item) => (
                <Button
                  key={`${review.id}-${item.vote}`}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const parsed = reviewVoteSchema.safeParse({ vote: item.vote });
                    if (!parsed.success) {
                      setVoteError(parsed.error.issues[0]?.message ?? 'Invalid vote payload');
                      return;
                    }

                    void (async () => {
                      setVoteError(null);
                      try {
                        const response = await authedApiFetch<unknown>(`/api/v1/reviews/${review.id}/vote`, {
                          method: 'POST',
                          body: JSON.stringify(parsed.data),
                        });
                        const voteResult = reviewVoteResponseSchema.parse(response);
                        setReviews((previous) =>
                          previous.map((current) =>
                            current.id === voteResult.reviewId
                              ? {
                                  ...current,
                                  helpfulVotesCount: voteResult.helpfulVotesCount,
                                  totalVotesCount: voteResult.totalVotesCount,
                                }
                              : current,
                          ),
                        );
                      } catch (e) {
                        if (isAuthError(e)) {
                          setVoteError('Login required to vote on reviews');
                          return;
                        }
                        setVoteError(e instanceof Error ? e.message : 'Unable to submit vote');
                      }
                    })();
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">{review.createdAt.toLocaleString()}</p>
          </li>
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
                const response = await loadReviews(nextCursor);
                setReviews((previous) => [...previous, ...response.data]);
                setHasNext(response.pageInfo.hasNext);
                setNextCursor(response.pageInfo.nextCursor);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Unable to load more reviews');
              } finally {
                setLoadingMore(false);
              }
            })();
          }}
        >
          {loadingMore ? 'Loading…' : 'Load more reviews'}
        </Button>
      ) : null}

      <form
        className="space-y-2 rounded border border-[var(--border)] p-3"
        action={(formData) => {
          const parsed = reviewCreateSchema.safeParse({
            productId,
            rating: String(formData.get('rating') ?? ''),
            title: String(formData.get('title') ?? '') || undefined,
            body: String(formData.get('body') ?? '') || undefined,
          });

          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? 'Invalid review payload');
            setSubmitMessage(null);
            return;
          }

          void (async () => {
            setSubmitting(true);
            setError(null);
            setSubmitMessage(null);
            try {
              await authedApiFetch('/api/v1/reviews', {
                method: 'POST',
                body: JSON.stringify(parsed.data),
              });
              setSubmitMessage('Review submitted. It may require approval before appearing publicly.');
            } catch (e) {
              if (isAuthError(e)) {
                setError('Login required to submit review');
                return;
              }
              setError(e instanceof Error ? e.message : 'Unable to submit review');
            } finally {
              setSubmitting(false);
            }
          })();
        }}
      >
        <h3 className="font-medium">Write a review</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="review-rating">Rating (1-5)</Label>
            <Input id="review-rating" name="rating" type="number" min={1} max={5} defaultValue={5} required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="review-title">Title (optional)</Label>
            <Input id="review-title" name="title" type="text" placeholder="Title (optional)" />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="review-body">Review details (optional)</Label>
          <Textarea id="review-body" name="body" rows={3} placeholder="Share your experience (optional)" />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit review'}
        </Button>
        {submitMessage ? <p className="text-xs text-emerald-700">{submitMessage}</p> : null}
      </form>
      </CardContent>
    </Card>
  );
};
