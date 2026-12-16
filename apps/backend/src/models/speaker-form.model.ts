import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISpeakerForm extends Document {
  eventId: Types.ObjectId;
  enabled: boolean;
  headline: string;
  description: string;
  deadline?: Date | null;
  tracks: string[];
  updatedAt: Date;
}

const speakerFormSchema = new Schema<ISpeakerForm>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      unique: true,
    },
    enabled: {
      type: Boolean,
      default: true,
      required: true,
    },
    headline: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    deadline: {
      type: Date,
      default: null,
    },
    tracks: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: {
      createdAt: false,
      updatedAt: true,
    },
    versionKey: false,
  },
);

speakerFormSchema.index({ eventId: 1 }, { unique: true });

export const SpeakerForm = mongoose.model<ISpeakerForm>(
  'SpeakerForm',
  speakerFormSchema,
);