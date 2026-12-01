import { Model, Types } from 'mongoose';

// Pending AI course records are excluded by the existing deletedAt filters.
export const aiBuildPending = new Date(1);

export interface AiCourseBuildWrite {
  id: Types.ObjectId;
}

export async function createAiBuildRecord<T>(
  model: Model<T>,
  fields: Record<string, unknown>,
  write?: AiCourseBuildWrite,
) {
  if (!write) return { doc: await model.create(fields), created: true };
  try {
    return {
      doc: await model.create({ ...fields, _id: write.id, deletedAt: aiBuildPending }),
      created: true,
    };
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    const doc = await model.findById(write.id);
    if (!doc) throw error;
    return { doc, created: false };
  }
}
