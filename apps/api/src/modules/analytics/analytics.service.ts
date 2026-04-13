import { Injectable, Logger } from '@nestjs/common';

type AnalyticsEventRecord = {
  id: string;
  event: string;
  payload: Record<string, unknown>;
  timestamp: string;
};

const MAX_IN_MEMORY_EVENTS = 500;
const encodeCursor = (id: string) => Buffer.from(id, 'utf8').toString('base64url');
const decodeCursor = (cursor: string) => Buffer.from(cursor, 'base64url').toString('utf8');

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger('GrowthAnalytics');
  private readonly events: AnalyticsEventRecord[] = [];
  private nextId = 1;

  track(event: string, payload: Record<string, unknown>) {
    const record: AnalyticsEventRecord = {
      id: String(this.nextId++),
      event,
      payload,
      timestamp: new Date().toISOString(),
    };

    this.events.push(record);
    if (this.events.length > MAX_IN_MEMORY_EVENTS) {
      this.events.shift();
    }

    this.logger.log(JSON.stringify(record));
  }

  listEvents(limit: number, cursor?: string) {
    const sorted = [...this.events].reverse();
    const decodedCursor = cursor ? decodeCursor(cursor) : null;
    const startIndex = decodedCursor ? sorted.findIndex((event) => event.id === decodedCursor) + 1 : 0;
    const rows = sorted.slice(Math.max(startIndex, 0), Math.max(startIndex, 0) + limit + 1);
    const hasNext = rows.length > limit;
    const data = hasNext ? rows.slice(0, limit) : rows;
    const last = data[data.length - 1];

    return {
      data,
      pageInfo: {
        hasNext,
        nextCursor: hasNext && last ? encodeCursor(last.id) : null,
      },
      meta: {
        retention: 'in-memory',
        maxEvents: MAX_IN_MEMORY_EVENTS,
      },
    };
  }
}
