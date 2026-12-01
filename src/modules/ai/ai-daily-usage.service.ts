import {
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AiDailyUsage } from './schemas/ai-daily-usage.schema';
import { AiMessage, AiMessageDocument, AiMessageRole } from './schemas/ai-message.schema';

const zone = 'Asia/Tashkent';
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short' });
const leaseMs = 5 * 60_000;
const retentionMs = 7 * 24 * 60 * 60_000;

export interface AiChatReservation {
  userId: Types.ObjectId;
  date: string;
  id: Types.ObjectId;
  expiresAt: Date;
}

@Injectable()
export class AiDailyUsageService implements OnModuleInit {
  private readonly limit: number;

  constructor(
    @InjectModel(AiDailyUsage.name) private readonly usage: Model<AiDailyUsage>,
    @InjectModel(AiMessage.name) private readonly messages: Model<AiMessageDocument>,
    config: ConfigService,
  ) {
    this.limit = config.get('ai.dailyLimit', 50);
  }

  async onModuleInit() {
    await this.usage.init();
  }

  private key(userId: string, now: Date) {
    return { userId: new Types.ObjectId(userId), date: calendar.format(now) };
  }

  private async recoverExpired(key: Pick<AiChatReservation, 'userId' | 'date'>, now: Date) {
    const doc = await this.usage.findOne({ ...key, 'pending.expiresAt': { $lte: now } }).lean();
    for (const pending of doc?.pending ?? []) {
      if (pending.expiresAt > now) continue;
      // The preallocated assistant _id is the persistence receipt. The pair must
      // be saved before the reservation is counted, even if the process restarted.
      const saved = await this.messages.exists({
        _id: pending.id,
        userId: key.userId,
        role: AiMessageRole.Assistant,
      });
      await this.settle({ ...key, ...pending }, Boolean(saved), now);
    }
  }

  async getUsage(userId: string) {
    const now = new Date();
    const key = this.key(userId, now);
    await this.recoverExpired(key, now);
    const doc = await this.usage.findOne(key).lean();
    const used = doc?.successful ?? 0;
    return {
      date: key.date,
      timezone: zone,
      used,
      limit: this.limit,
      remaining: Math.max(0, this.limit - used),
    };
  }

  async reserve(userId: string): Promise<AiChatReservation> {
    const limitReached = () =>
      new HttpException(
        'Bugungi AI yordamchi limitingiz tugadi. Ertaga qayta foydalanishingiz mumkin.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (this.limit === 0) throw limitReached();
    const now = new Date();
    const key = this.key(userId, now);
    try {
      await this.usage.updateOne(
        key,
        {
          $setOnInsert: { ...key, expiresAt: new Date(now.getTime() + retentionMs) },
        },
        { upsert: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
    await this.recoverExpired(key, now);
    const pending = { id: new Types.ObjectId(), expiresAt: new Date(now.getTime() + leaseMs) };
    const result = await this.usage.updateOne(
      {
        ...key,
        $expr: {
          $lt: [{ $add: ['$successful', { $size: '$pending' }] }, this.limit],
        },
      },
      { $push: { pending } },
    );
    if (result.modifiedCount === 0) {
      const doc = await this.usage.findOne(key).lean();
      if ((doc?.successful ?? 0) >= this.limit) throw limitReached();
      throw new HttpException(
        'AI so‘rovlari bajarilmoqda. Birozdan so‘ng qayta urining.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return { ...key, ...pending };
  }

  private settle(reservation: AiChatReservation, success: boolean, expiredAt?: Date) {
    return this.usage.updateOne(
      {
        userId: reservation.userId,
        date: reservation.date,
        pending: {
          $elemMatch: {
            id: reservation.id,
            ...(expiredAt ? { expiresAt: { $lte: expiredAt } } : {}),
          },
        },
      },
      {
        $pull: { pending: { id: reservation.id } },
        ...(success ? { $inc: { successful: 1 } } : {}),
      },
    );
  }

  async complete(reservation: AiChatReservation) {
    await this.settle(reservation, true);
  }

  async release(reservation: AiChatReservation) {
    await this.settle(reservation, false);
  }

  async renewForPersistence(reservation: AiChatReservation) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + leaseMs);
    const result = await this.usage.updateOne(
      {
        userId: reservation.userId,
        date: reservation.date,
        pending: { $elemMatch: { id: reservation.id, expiresAt: { $gt: now } } },
      },
      { $set: { 'pending.$.expiresAt': expiresAt } },
    );
    if (!result.matchedCount) {
      throw new ServiceUnavailableException(
        'AI so‘rovi uchun ajratilgan vaqt tugadi. Qayta urining.',
      );
    }
  }
}
