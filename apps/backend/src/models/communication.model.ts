import { Schema, model, Document, Types } from 'mongoose';
import { CommunicationChannel, CommunicationStatus } from './types';

export interface ICommunication extends Document {
  eventId: Types.ObjectId;
  channel: CommunicationChannel;
  subject: string;
  preview: string;
  audience: string;
  status: CommunicationStatus;
  recipients: number;
  sentAt?: Date;
  createdAt: Date;
}

const communicationSchema = new Schema<ICommunication>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },

    channel: {
      type: String,
      enum: Object.values(CommunicationChannel),
      default: CommunicationChannel.EMAIL,
    },

    subject: {
      type: String,
      required: true,
      trim: true,
    },

    preview: {
      type: String,
      default: '',
      trim: true,
    },

    audience: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: Object.values(CommunicationStatus),
      default: CommunicationStatus.QUEUED,
    },

    recipients: {
      type: Number,
      default: 0,
      min: 0,
    },

    sentAt: {
      type: Date,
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

communicationSchema.index({ eventId: 1, createdAt: -1 });

export const Communication = model<ICommunication>(
  'Communication',
  communicationSchema,
);