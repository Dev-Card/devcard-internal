import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISponsorTier extends Document {
  eventId: Types.ObjectId;
  name: string;
  priceMinor: number;
  currency: string;
  benefits: string[];
  displayOrder: number;
  createdAt: Date;
}

const sponsorTierSchema = new Schema<ISponsorTier>(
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
    },
    priceMinor: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
    },
    benefits: {
      type: [String],
      default: [],
    },
    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

sponsorTierSchema.index({ eventId: 1, displayOrder: 1 });

export const SponsorTier =  mongoose.model<ISponsorTier>(
  'SponsorTier',
  sponsorTierSchema
);