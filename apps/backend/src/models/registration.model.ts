import mongoose, { Schema, Document, Types } from 'mongoose';
import { CheckInStatus, RegistrationStatus } from './types';

export interface IAttendeeNote {
  body: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
}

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
  ticketNumber: String;
  ticketId: Types.ObjectId
  checkInStatus: CheckInStatus
  notes: IAttendeeNote[];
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
    ticketNumber: {
      type: String,
      default: null, 
    },
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: "Ticket"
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
    checkInStatus: {
      type: String,
      enum: Object.values(CheckInStatus),
      default: CheckInStatus.NOT_CHECKED_IN,
      required: true,
    },
    notes: [
      {
        body: {
          type: String,
          required: true,
          trim: true,
        },
        createdBy: {
          type: Schema.Types.ObjectId,
          ref: 'OrganizerProfile',
          required: true,
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

registrationSchema.index({ eventId: 1, status: 1 });
registrationSchema.index({ eventId: 1, holderEmail: 1 });
registrationSchema.index({ ownerUserId: 1 });

const Registration = mongoose.model<IRegistration>(
  'Registration',
  registrationSchema
);

export default Registration;