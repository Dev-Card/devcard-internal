import mongoose, { Schema, Document, Types } from 'mongoose';
import { SponsorApplicationStatus, SponserInvitationStatus, SponsorSource } from './types';

export interface ISponsorApplication extends Document {
  eventId: Types.ObjectId;
  company: string;
  contactName: string;
  email: string;
  phone: string;
  website: string;
  description: string;
  budget: string;
  status: SponsorApplicationStatus;
  source: SponsorSource
  invitaionStatus: SponserInvitationStatus
  sponsorId?: Types.ObjectId | null;
  createdAt: Date;
  reviewedAt?: Date | null;
}

const sponsorApplicationSchema = new Schema<ISponsorApplication>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
    },
    contactName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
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
    budget: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(SponsorApplicationStatus),
      default: SponsorApplicationStatus.UNDER_REVIEW,
      required: true,
    },
    source: {
      type: String,
      enum: Object.values(SponsorSource),
      default: SponsorSource.PUBLIC_FORM,
      required: true,
    },
    invitaionStatus: {
      type: String,
      enum: Object.values(SponserInvitationStatus),
      default: SponserInvitationStatus.PENDING,
      required: true,
    },
    sponsorId: {
      type: Schema.Types.ObjectId,
      ref: 'Sponsor',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

sponsorApplicationSchema.index({ eventId: 1, status: 1, createdAt: -1 });
sponsorApplicationSchema.index({ eventId: 1, email: 1 });

export const SponsorApplication = mongoose.model<ISponsorApplication>(
  'SponsorApplication',
  sponsorApplicationSchema,
);