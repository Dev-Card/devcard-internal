import mongoose, { Document, Schema, Types } from 'mongoose';
import { SponsorStatus } from './types';

export interface ISponsor extends Document {
  eventId: Types.ObjectId;
  tierId: Types.ObjectId;
  name: string;
  logoColor: string;
  website: string;
  description: string;
  status: SponsorStatus;
  createdAt: Date;
}

const sponsorSchema = new Schema<ISponsor>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    tierId: {
      type: Schema.Types.ObjectId,
      ref: 'SponsorTier',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    logoColor: {
      type: String,
      default: '#2A2A2A',
    },
    website: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(SponsorStatus),
      default: SponsorStatus.PROSPECT,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

sponsorSchema.index({ eventId: 1, status: 1 });

export const Sponsor = mongoose.model<ISponsor>('Sponsor', sponsorSchema);