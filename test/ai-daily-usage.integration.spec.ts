import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Connection, Model, Types, createConnection } from 'mongoose';
import { AiDailyUsageService } from '../src/modules/ai/ai-daily-usage.service';
import { AiDailyUsage, AiDailyUsageSchema } from '../src/modules/ai/schemas/ai-daily-usage.schema';
import {
  AiMessage,
  AiMessageDocument,
  AiMessageRole,
  AiMessageSchema,
} from '../src/modules/ai/schemas/ai-message.schema';

const mongo = process.env.AI_TEST_MONGO_URI;
const testMongo = mongo ? describe : describe.skip;
const database = `inklusteam_ai_test_${randomUUID().replace(/-/g, '')}`;

testMongo('daily AI usage with isolated MongoDB', () => {
  let connection: Connection;
  let usage: Model<AiDailyUsage>;
  let messages: Model<AiMessageDocument>;
  let quota: AiDailyUsageService;
  const midnight = new Date();
  midnight.setUTCDate(midnight.getUTCDate() + 1);
  midnight.setUTCHours(19, 0, 0, 0);
  const firstDate = midnight.toISOString().slice(0, 10);
  const nextDate = new Date(midnight.getTime() + 5 * 60 * 60_000).toISOString().slice(0, 10);
  let clockValue = new Date(midnight.getTime() - 500);
  const config = new ConfigService({ ai: { dailyLimit: 2 } });
  const student = new Types.ObjectId().toString();
  const other = new Types.ObjectId().toString();

  beforeAll(async () => {
    if (!mongo || !/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(mongo)) {
      throw new Error('Use a dedicated loopback MongoDB server for this test.');
    }
    connection = await createConnection(mongo, {
      dbName: database,
      serverSelectionTimeoutMS: 5000,
    }).asPromise();
    usage = connection.model(AiDailyUsage.name, AiDailyUsageSchema);
    messages = connection.model(
      AiMessage.name,
      AiMessageSchema,
    ) as unknown as Model<AiMessageDocument>;
    await Promise.all([usage.init(), messages.init()]);
    quota = new AiDailyUsageService(usage, messages, config);
    jest.useFakeTimers({
      doNotFake: [
        'nextTick',
        'setImmediate',
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'performance',
      ],
    });
    jest.setSystemTime(clockValue);
  });

  afterAll(async () => {
    jest.useRealTimers();
    if (connection?.readyState === 1) await connection.dropDatabase();
    await connection?.close();
  });

  it('enforces concurrent reservations, counts successful requests exactly once, and resets at Tashkent midnight', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => quota.reserve(student)),
    );
    const reservations = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    );
    expect(reservations).toHaveLength(2);
    expect(
      results
        .filter((result) => result.status === 'rejected')
        .every((result) => result.reason.getStatus() === 429),
    ).toBe(true);
    expect(await quota.getUsage(student)).toMatchObject({ date: firstDate, used: 0 });
    await quota.release(reservations[0]);
    const replacement = await quota.reserve(student);
    await Promise.all([quota.complete(replacement), quota.complete(replacement)]);
    await quota.complete(reservations[1]);
    await expect(quota.reserve(student)).rejects.toThrow('Bugungi AI yordamchi limitingiz tugadi');
    const otherRequest = await quota.reserve(other);
    await quota.release(otherRequest);
    expect(await quota.getUsage(other)).toMatchObject({ used: 0, remaining: 2 });

    const reconnected = await createConnection(mongo!, { dbName: database }).asPromise();
    try {
      const reopenedQuota = new AiDailyUsageService(
        reconnected.model(AiDailyUsage.name, AiDailyUsageSchema),
        reconnected.model(AiMessage.name, AiMessageSchema) as unknown as Model<AiMessageDocument>,
        config,
      );
      expect(await reopenedQuota.getUsage(student)).toMatchObject({ used: 2, remaining: 0 });
    } finally {
      await reconnected.close();
    }

    clockValue = midnight;
    jest.setSystemTime(clockValue);
    expect(await quota.getUsage(student)).toMatchObject({ date: nextDate, used: 0, remaining: 2 });
  });

  it('recovers stale reservations, counting only the persisted assistant receipt', async () => {
    const first = await quota.reserve(student);
    await quota.reserve(student);
    await messages.create({
      _id: first.id,
      userId: first.userId,
      chatId: new Types.ObjectId(),
      role: AiMessageRole.Assistant,
      content: 'Test javobi',
    });
    jest.setSystemTime(new Date(clockValue.getTime() + 6 * 60_000));
    const reopened = new AiDailyUsageService(usage, messages, config);
    expect(await reopened.getUsage(student)).toMatchObject({ used: 1, remaining: 1 });
    expect(await reopened.getUsage(student)).toMatchObject({ used: 1 });
    const available = await reopened.reserve(student);
    await reopened.release(available);
  });

  it('returns 429 with a limit of zero', async () => {
    const disabled = new AiDailyUsageService(
      usage,
      messages,
      new ConfigService({ ai: { dailyLimit: 0 } }),
    );
    await expect(disabled.reserve(student)).rejects.toMatchObject({ status: 429 });
    expect(await disabled.getUsage(student)).toMatchObject({ limit: 0, remaining: 0 });
  });
});
