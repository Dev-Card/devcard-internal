import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISponsorFormConfig extends Document {
  eventId: Types.ObjectId;
  enabled: boolean;
  headline: string;
  description: string;
  deadline?: Date | null;
  updatedAt: Date;
  lookingFor: string;
  contactEmail: string;
}

const sponsorFormConfigSchema = new Schema<ISponsorFormConfig>(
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
    lookingFor: {
      type: String,
      default: null,
    },
    contactEmail: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
    versionKey: false,
  },
);

export const SponsorFormConfig = mongoose.model<ISponsorFormConfig>(
  'SponsorFormConfig',
  sponsorFormConfigSchema,
);