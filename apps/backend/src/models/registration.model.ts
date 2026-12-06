import mongoose, { Schema, Document, Types } from 'mongoose';
import { RegistrationStatus } from './types';

export interface IRegistration extends Document {
  eventId: Types.ObjectId;
  ownerUserId?: Types.ObjectId;

  status: RegistrationStatus;
  participantCategory: string;
  answers: Record<string, unknown>;

  holderName: string;
  holderEmail: string;
  phone: string;
  institution: string;
  jobTitle: string;
  paymentStatus: string;

  createdAt: Date;
  updatedAt: Date;
}

const registrationSchema = new Schema<IRegistration>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    ownerUserId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
    },
    status: {
      type: String,
      enum: Object.values(RegistrationStatus),
      default: RegistrationStatus.PENDING,
    },
    participantCategory: {
      type: String,
      default: 'Attendee',
    },
    answers: {
      type: Schema.Types.Mixed,
      required: true,
    },
    holderName: {
      type: String,
      required: true,
    },
    holderEmail: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      default: '',
    },
    institution: {
      type: String,
      default: '',
    },
    jobTitle: {
      type: String,
      default: '',
    },
    paymentStatus: {
      type: String,
      default: 'FREE',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

registrationSchema.index({ eventId: 1, status: 1 });
registrationSchema.index({ eventId: 1, holderEmail: 1 });
registrationSchema.index({ ownerUserId: 1 });
registrationSchema.index({ ownerGuestId: 1 });

const Registration = mongoose.model<IRegistration>(
  'Registration',
  registrationSchema
);

export default Registration;