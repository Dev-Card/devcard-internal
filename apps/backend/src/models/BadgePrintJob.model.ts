import { Schema, model, Document, Types } from 'mongoose';
import { BadgeJobStatus } from './types';

export interface IBadgePrintJob extends Document {
  eventId: Types.ObjectId;
  status: BadgeJobStatus;
  printer: string;
  total: number;
  printed: number;
  createdAt: Date;
  updatedAt: Date;
}

const badgePrintJobSchema = new Schema<IBadgePrintJob>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },

    status: {
      type: String,
      enum: Object.values(BadgeJobStatus),
      default: BadgeJobStatus.QUEUED,
    },

    printer: {
      type: String,
      required: true,
      trim: true,
    },

    total: {
      type: Number,
      required: true,
      min: 0,
    },

    printed: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

badgePrintJobSchema.index({ eventId: 1, createdAt: -1 });

export const BadgePrintJob = model<IBadgePrintJob>(
  'BadgePrintJob',
  badgePrintJobSchema,
);