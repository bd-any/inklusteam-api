import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateLearningEventDto } from './dto/create-learning-event.dto';
import { AiProfile, AiProfileDocument } from './schemas/ai-profile.schema';
import {
  AiRecommendation,
  AiRecommendationDocument,
} from './schemas/ai-recommendation.schema';
import {
  LearningEvent,
  LearningEventDocument,
  LearningEventType,
} from './schemas/learning-event.schema';

@Injectable()
export class MonitoringService {
  constructor(
    @InjectModel(LearningEvent.name)
    private readonly learningEventModel: Model<LearningEventDocument>,
    @InjectModel(AiProfile.name)
    private readonly aiProfileModel: Model<AiProfileDocument>,
    @InjectModel(AiRecommendation.name)
    private readonly aiRecommendationModel: Model<AiRecommendationDocument>,
  ) {}

  async createEvent(studentId: string, dto: CreateLearningEventDto) {
    const event = await this.learningEventModel.create({
      studentId: new Types.ObjectId(studentId),
      courseId: dto.courseId ? new Types.ObjectId(dto.courseId) : undefined,
      eventType: dto.eventType,
      topic: dto.topic,
      score: dto.score,
      metadata: dto.metadata ?? {},
      createdBy: new Types.ObjectId(studentId),
      updatedBy: new Types.ObjectId(studentId),
    });

    await this.recalculateProfile(studentId);
    return event;
  }

  private async buildProfile(studentId: string) {
    const events = await this.learningEventModel
      .find({ studentId: new Types.ObjectId(studentId), deletedAt: null })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    const weakTopicCounts = new Map<string, number>();
    let riskScore = 0;

    for (const event of events) {
      if (event.eventType === LearningEventType.QuizSubmitted && typeof event.score === 'number') {
        if (event.score < 60) {
          riskScore += 20;
          if (event.topic) {
            weakTopicCounts.set(event.topic, (weakTopicCounts.get(event.topic) ?? 0) + 1);
          }
        }
      }

      if (event.eventType === LearningEventType.WrongAnswer && event.topic) {
        riskScore += 8;
        weakTopicCounts.set(event.topic, (weakTopicCounts.get(event.topic) ?? 0) + 1);
      }
    }

    const lastActivity = events[0]?.createdAt ? new Date(events[0].createdAt).getTime() : 0;
    const inactiveDays = lastActivity
      ? Math.floor((Date.now() - lastActivity) / (24 * 60 * 60 * 1000))
      : 7;

    if (inactiveDays >= 5) {
      riskScore += 20;
    }

    const weakTopics = Array.from(weakTopicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([topic]) => topic);
    const heatmap = Object.fromEntries(weakTopicCounts.entries());

    return {
      riskScore: Math.min(100, riskScore),
      weakTopics,
      heatmap,
      summary:
        riskScore > 60
          ? 'Qo‘shimcha nazorat va qisqa takrorlash tavsiya etiladi.'
          : 'O‘quv ritmi barqaror. Keyingi murakkab mavzuga o‘tish mumkin.',
    };
  }

  async recalculateProfile(studentId: string) {
    const profile = await this.buildProfile(studentId);

    return this.aiProfileModel.findOneAndUpdate(
      { studentId: new Types.ObjectId(studentId) },
      {
        ...profile,
        updatedBy: new Types.ObjectId(studentId),
        $setOnInsert: {
          studentId: new Types.ObjectId(studentId),
          createdBy: new Types.ObjectId(studentId),
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );
  }

  async getProfile(studentId: string) {
    return (
      (await this.aiProfileModel.findOne({ studentId: new Types.ObjectId(studentId) }).lean()) ??
      (await this.recalculateProfile(studentId))
    );
  }

  async getRiskScore(studentId: string) {
    const profile = await this.getProfile(studentId);
    return {
      riskScore: profile.riskScore,
      level: profile.riskScore >= 70 ? 'high' : profile.riskScore >= 40 ? 'medium' : 'low',
    };
  }

  async generateRecommendations(studentId: string) {
    const profile = await this.getProfile(studentId);
    const weakTopics = profile.weakTopics ?? [];
    const recommendations = weakTopics.length
      ? weakTopics.map((topic) => ({
          studentId: new Types.ObjectId(studentId),
          title: `${topic} bo‘yicha mikrodars`,
          description:
            'Past natija yoki takroriy xatolar sababli 10 daqiqalik takrorlash va bitta quiz tavsiya qilinadi.',
          topic,
          source: 'rule_based',
          createdBy: new Types.ObjectId(studentId),
          updatedBy: new Types.ObjectId(studentId),
        }))
      : [
          {
            studentId: new Types.ObjectId(studentId),
            title: 'Murakkab fizika laboratoriyasi challenge',
            description:
              'Natijalar barqaror. Om qonuni, optik kuch yoki muqobil energiya laboratoriyasi bo‘yicha challenge bajarish mumkin.',
            topic: 'Challenge',
            source: 'rule_based',
            createdBy: new Types.ObjectId(studentId),
            updatedBy: new Types.ObjectId(studentId),
          },
        ];

    await this.aiRecommendationModel.deleteMany({
      studentId: new Types.ObjectId(studentId),
      source: 'rule_based',
      dismissed: false,
    });

    return this.aiRecommendationModel.insertMany(recommendations);
  }

  async getRecommendations(studentId: string) {
    const items = await this.aiRecommendationModel
      .find({
        studentId: new Types.ObjectId(studentId),
        dismissed: false,
        deletedAt: null,
      })
      .sort({ createdAt: -1 })
      .lean();

    if (items.length) {
      return items;
    }

    return this.generateRecommendations(studentId);
  }
}
