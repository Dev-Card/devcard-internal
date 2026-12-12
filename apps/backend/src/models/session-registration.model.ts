import mongoose, { Document, Schema, Types } from 'mongoose';
import { SessionRegistrationStatus } from './types';

export interface ISessionRegistration extends Document {
  eventId: Types.ObjectId;
  workshopId: Types.ObjectId;
  registrationId: Types.ObjectId;
  attendeeName: string;
  status: SessionRegistrationStatus;
  createdAt: Date;
}

const sessionRegistrationSchema = new Schema<ISessionRegistration>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    workshopId: {
      type: Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
    },
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: 'Registration',
      required: true,
    },
    attendeeName: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(SessionRegistrationStatus),
      default: SessionRegistrationStatus.REGISTERED,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

sessionRegistrationSchema.index(
  { workshopId: 1, registrationId: 1 },
  { unique: true }
);

sessionRegistrationSchema.index({ eventId: 1, status: 1 });

const SessionRegistration = mongoose.model<ISessionRegistration>(
  'SessionRegistration',
  sessionRegistrationSchema
);

export default SessionRegistration;