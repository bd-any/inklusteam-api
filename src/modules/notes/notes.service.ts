import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { buildPaginationMeta } from '../../common/utils/pagination.util';
import { AuditService } from '../audit/audit.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';
import { Note, NoteDocument } from './schemas/note.schema';

@Injectable()
export class NotesService {
  constructor(
    @InjectModel(Note.name)
    private readonly noteModel: Model<NoteDocument>,
    private readonly auditService: AuditService,
  ) {}

  async create(userId: string, dto: CreateNoteDto) {
    const note = await this.noteModel.create({
      ...dto,
      userId: new Types.ObjectId(userId),
      createdBy: new Types.ObjectId(userId),
      updatedBy: new Types.ObjectId(userId),
    });

    await this.auditService.log({
      actorId: userId,
      action: 'note.created',
      entity: Note.name,
      entityId: note.id,
    });

    return note;
  }

  async list(userId: string, query: PaginationQueryDto) {
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      deletedAt: null,
    };

    if (query.search) {
      filter.$text = { $search: query.search };
    }

    const [items, total] = await Promise.all([
      this.noteModel
        .find(filter)
        .sort({ pinned: -1, updatedAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      this.noteModel.countDocuments(filter),
    ]);

    return {
      items,
      meta: buildPaginationMeta(total, query),
    };
  }

  async update(noteId: string, userId: string, dto: UpdateNoteDto) {
    const note = await this.noteModel.findOneAndUpdate(
      {
        _id: noteId,
        userId,
        deletedAt: null,
      },
      {
        ...dto,
        updatedBy: new Types.ObjectId(userId),
      },
      { new: true },
    );

    if (!note) {
      throw new NotFoundException('Note not found');
    }

    return note;
  }

  async remove(noteId: string, userId: string) {
    const result = await this.noteModel.findOneAndUpdate(
      {
        _id: noteId,
        userId,
        deletedAt: null,
      },
      {
        deletedAt: new Date(),
        updatedBy: new Types.ObjectId(userId),
      },
      { new: true },
    );

    if (!result) {
      throw new NotFoundException('Note not found');
    }

    return { success: true };
  }
}
