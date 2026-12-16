import { Schema, model, Document, Types } from 'mongoose';
import { BadgeStatus } from './types';

export interface IBadgeDesign extends Document {
  eventId: Types.ObjectId;
  name: string;
  description: string;
  layout: string;
  accent: string;
  fields: Record<string, unknown>[];
  footer: string;
  backgroundImage?: string;
  backgroundPreset?: string;
  canvasFields?: Record<string, unknown>[];
  canvasWidth?: number;
  canvasHeight?: number;
  previewAttendeeId?: string;
  previewAttendeeName?: string;
  status: BadgeStatus;
  createdAt: Date;
  updatedAt: Date;
}

const badgeDesignSchema = new Schema<IBadgeDesign>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },

    layout: {
      type: String,
      required: true,
      trim: true,
    },

    accent: {
      type: String,
      required: true,
      trim: true,
    },

    fields: {
      type: [{ type: Schema.Types.Mixed }],
      default: [],
    },

    footer: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },

    // Image-backed template background.
    backgroundImage: {
      type: String,
    },

    backgroundPreset: {
      type: String,
      trim: true,
    },

    canvasFields: {
      type: [{ type: Schema.Types.Mixed }],
      default: undefined,
    },

    canvasWidth: {
      type: Number,
      min: 200,
      max: 2000,
    },

    canvasHeight: {
      type: Number,
      min: 200,
      max: 2000,
    },

    previewAttendeeId: {
      type: String,
    },

    previewAttendeeName: {
      type: String,
    },

    status: {
      type: String,
      enum: Object.values(BadgeStatus),
      default: BadgeStatus.ACTIVE,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (_doc, ret: Record<string, any>) => {
        ret.id = String(ret._id);
        delete ret._id;
        return ret;
      },
    },
  },
);

badgeDesignSchema.index({ eventId: 1, createdAt: -1 });

export const BadgeDesign = model<IBadgeDesign>('BadgeDesign', badgeDesignSchema);