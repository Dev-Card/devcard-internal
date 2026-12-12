import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISponsorAnalytics extends Document {
  sponsorId: Types.ObjectId;
  impressions: number;
  profileViews: number;
  leads: number;
  qrScans: number;
  updatedAt: Date;
}

const sponsorAnalyticsSchema = new Schema<ISponsorAnalytics>(
  {
    sponsorId: {
      type: Schema.Types.ObjectId,
      ref: 'Sponsor',
      required: true,
      unique: true,
    },
    impressions: {
      type: Number,
      default: 0,
      min: 0,
    },
    profileViews: {
      type: Number,
      default: 0,
      min: 0,
    },
    leads: {
      type: Number,
      default: 0,
      min: 0,
    },
    qrScans: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
    versionKey: false,
  }
);

export const SponsorAnalytics =  mongoose.model<ISponsorAnalytics>(
  'SponsorAnalytics',
  sponsorAnalyticsSchema
);