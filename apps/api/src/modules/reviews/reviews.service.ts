import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { products, reviews, reviewVotes } from '@repo/db';
import type { ProductReviewsQueryInput, ReviewCreateInput, ReviewModerationInput, ReviewVoteInput } from '@repo/validation';
import { and, desc, eq, lt, or, sql } from 'drizzle-orm';

import { AnalyticsService } from '../analytics/analytics.service';
import { mapDatabaseConstraintError } from '../common/database-error.util';
import { DatabaseService } from '../database/database.service';

const encodeCursor = (createdAt: Date, id: string) => Buffer.from(`${createdAt.toISOString()}|${id}`, 'utf8').toString('base64url');

const decodeCursor = (cursor: string): { createdAt: Date; id: string } => {
  const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
  const [timestamp, id] = decoded.split('|');
  if (!timestamp || !id) {
    throw new BadRequestException({ code: 'INVALID_CURSOR', message: 'Invalid cursor format' });
  }

  const createdAt = new Date(timestamp);
  if (Number.isNaN(createdAt.getTime())) {
    throw new BadRequestException({ code: 'INVALID_CURSOR', message: 'Invalid cursor timestamp' });
  }

  return { createdAt, id };
};

@Injectable()
export class ReviewsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  async createReview(userId: string, input: ReviewCreateInput) {
    const product = await this.databaseService.db.query.products.findFirst({ where: eq(products.id, input.productId) });
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found' });
    }

    try {
      const [created] = await this.databaseService.db
        .insert(reviews)
        .values({
          userId,
          productId: input.productId,
          rating: input.rating,
          title: input.title,
          body: input.body,
          status: 'pending',
          isVerifiedPurchase: false,
        })
        .returning();

      if (!created) {
        throw new BadRequestException({ code: 'REVIEW_CREATE_FAILED', message: 'Unable to create review' });
      }

      this.analyticsService.track('review.created', {
        reviewId: created.id,
        productId: created.productId,
        userId,
        rating: created.rating,
      });

      return created;
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        unique: {
          reviews_user_product_unique_idx: {
            code: 'REVIEW_ALREADY_EXISTS',
            message: 'A review for this product already exists for this user',
          },
        },
        foreignKey: {
          reviews_product_id_products_id_fk: {
            code: 'PRODUCT_NOT_FOUND',
            message: 'Product not found',
          },
        },
      });

      if (mapped instanceof ConflictException) {
        throw mapped;
      }
      if (mapped) {
        throw mapped;
      }
      throw error;
    }
  }

  async listProductReviews(productId: string, roles: string[], query: ProductReviewsQueryInput) {
    const hasModerationAccess = roles.includes('admin') || roles.includes('manager');
    let whereClause = eq(reviews.productId, productId);

    const statusFilter = hasModerationAccess ? query.status : query.status && query.status !== 'approved' ? null : 'approved';
    if (statusFilter === null) {
      return { data: [], pageInfo: { hasNext: false, nextCursor: null } };
    }
    if (statusFilter) {
      whereClause = and(whereClause, eq(reviews.status, statusFilter))!;
    }

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      whereClause = and(
        whereClause,
        or(lt(reviews.createdAt, decoded.createdAt), and(eq(reviews.createdAt, decoded.createdAt), lt(reviews.id, decoded.id)))!,
      )!;
    }

    const rows = await this.databaseService.db
      .select()
      .from(reviews)
      .where(whereClause)
      .orderBy(desc(reviews.createdAt), desc(reviews.id))
      .limit(query.limit + 1);

    const hasNext = rows.length > query.limit;
    const data = hasNext ? rows.slice(0, query.limit) : rows;
    const last = data[data.length - 1];

    return {
      data,
      pageInfo: {
        hasNext,
        nextCursor: hasNext && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    };
  }

  async voteOnReview(userId: string, reviewId: string, input: ReviewVoteInput) {
    const review = await this.databaseService.db.query.reviews.findFirst({ where: eq(reviews.id, reviewId) });
    if (!review) {
      throw new NotFoundException({ code: 'REVIEW_NOT_FOUND', message: 'Review not found' });
    }
    if (review.status !== 'approved') {
      throw new BadRequestException({ code: 'REVIEW_NOT_APPROVED', message: 'Votes are only allowed on approved reviews' });
    }

    return this.databaseService.db.transaction(async (tx) => {
      await tx
        .insert(reviewVotes)
        .values({ reviewId, userId, vote: input.vote })
        .onConflictDoUpdate({
          target: [reviewVotes.reviewId, reviewVotes.userId],
          set: { vote: input.vote },
        });

      const [voteSummary] = await tx
        .select({
          helpfulVotesCount: sql<number>`coalesce(sum(case when ${reviewVotes.vote} = 1 then 1 else 0 end), 0)`,
          totalVotesCount: sql<number>`count(*)`,
        })
        .from(reviewVotes)
        .where(eq(reviewVotes.reviewId, reviewId));

      const helpfulVotesCount = Number(voteSummary?.helpfulVotesCount ?? 0);
      const totalVotesCount = Number(voteSummary?.totalVotesCount ?? 0);

      await tx
        .update(reviews)
        .set({ helpfulVotesCount, totalVotesCount, updatedAt: new Date() })
        .where(eq(reviews.id, reviewId));

      this.analyticsService.track('review.voted', {
        reviewId,
        userId,
        vote: input.vote,
        helpfulVotesCount,
        totalVotesCount,
      });

      return {
        reviewId,
        userId,
        vote: input.vote,
        helpfulVotesCount,
        totalVotesCount,
      };
    });
  }

  async moderateReview(moderatedByUserId: string, reviewId: string, input: ReviewModerationInput) {
    const [updated] = await this.databaseService.db
      .update(reviews)
      .set({ status: input.status, updatedAt: new Date() })
      .where(eq(reviews.id, reviewId))
      .returning();

    if (!updated) {
      throw new NotFoundException({ code: 'REVIEW_NOT_FOUND', message: 'Review not found' });
    }

    this.analyticsService.track('review.moderated', {
      reviewId: updated.id,
      productId: updated.productId,
      moderatedByUserId,
      status: updated.status,
    });

    return updated;
  }
}
