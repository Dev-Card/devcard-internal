import mongoose, { Schema, Document, Types } from 'mongoose';
import { EventRole, SpeakerApplicationStatus, SpeakerInvitationStatus } from './types';

export interface ISpeakerApplication extends Document {
  eventId: Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  company: string;
  role: EventRole;
  topic: string;
  format: string;
  bio: string;
  website: string;
  linkedin: string;
  status: SpeakerApplicationStatus;
  invitationStatus: SpeakerInvitationStatus
  speakerId?: Types.ObjectId | null;
  createdAt: Date;
  reviewedAt?: Date | null;
}

const speakerApplicationSchema = new Schema<ISpeakerApplication>(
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
    company: {
      type: String,
      default: '',
      trim: true,
    },
    role: {
        type: String,
        enum: Object.values(EventRole),
        default: EventRole.SPEAKER
    },
    topic: {
      type: String,
      required: true,
      trim: true,
    },
    format: {
      type: String,
      default: 'Talk',
      trim: true,
    },
    bio: {
      type: String,
      default: '',
      trim: true,
    },
    website: {
      type: String,
      default: '',
      trim: true,
    },
    linkedin: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(SpeakerApplicationStatus),
      default: SpeakerApplicationStatus.UNDER_REVIEW,
      required: true,
    },
    invitationStatus: {
      type: String,
      enum: Object.values(SpeakerInvitationStatus),
      default: SpeakerInvitationStatus.PENDING,
      required: true,
    },
    speakerId: {
      type: Schema.Types.ObjectId,
      ref: 'Speaker',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
    versionKey: false,
  },
);

speakerApplicationSchema.index({ eventId: 1, status: 1, createdAt: -1 });
speakerApplicationSchema.index({ eventId: 1, email: 1 });

export const SpeakerApplication = mongoose.model<ISpeakerApplication>(
  'SpeakerApplication',
  speakerApplicationSchema,
);