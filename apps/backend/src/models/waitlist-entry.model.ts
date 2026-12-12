import mongoose, { Schema, Document, Types } from 'mongoose';
import { WaitlistStatus } from './types';

export interface IWaitlistEntry extends Document {
  eventId: Types.ObjectId;
  organizerId: Types.ObjectId; 
  name: string;
  email: string;
  position: number;
  status: WaitlistStatus;
  offerExpiresAt?: Date;
  registrationId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const waitlistEntrySchema = new Schema<IWaitlistEntry>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    organizerId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    position: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(WaitlistStatus),
      default: WaitlistStatus.WAITING,
    },
    offerExpiresAt: Date,
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: 'Registration',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

waitlistEntrySchema.index({ eventId: 1, status: 1, position: 1 });
waitlistEntrySchema.index({ eventId: 1, email: 1 });

const WaitlistEntry = mongoose.model<IWaitlistEntry>(
  'WaitlistEntry',
  waitlistEntrySchema
);

export default WaitlistEntry;