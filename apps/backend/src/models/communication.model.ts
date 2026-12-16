import mongoose, { Schema, Document, Types } from 'mongoose';
import { CommunicationChannel, CommunicationStatus, CommunicationAudienceKey } from './types';

export interface ICommunicationDelivery {
  total: number;
  queued: number;
  sent: number;
  delivered: number;
  failed: number;
  bounced: number;
  complained: number;
  opened?: number;
  clicked?: number;
}

export interface ICommunication extends Document {
  eventId: Types.ObjectId;
  channel: CommunicationChannel;
  subject: string;
  body: string;
  preview: string;
  audience: string;
  audienceKey: CommunicationAudienceKey;
  status: CommunicationStatus;
  recipients: number;
  delivery: ICommunicationDelivery;
  queuedAt?: Date;
  startedAt?: Date;
  sentAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  lastError?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  provider?: string;
  test: boolean;
}

const communicationDeliverySchema = new Schema<ICommunicationDelivery>(
  {
    total: { type: Number, default: 0 },
    queued: { type: Number, default: 0 },
    sent: { type: Number, default: 0 },
    delivered: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    bounced: { type: Number, default: 0 },
    complained: { type: Number, default: 0 },
    opened: { type: Number },
    clicked: { type: Number },
  },
  { _id: false },
);

const communicationSchema = new Schema<ICommunication>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: Object.values(CommunicationChannel),
      required: true,
      default: CommunicationChannel.EMAIL,
    },
    subject: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    preview: { type: String, default: '' },
    audience: { type: String, required: true, trim: true },
    audienceKey: {
      type: String,
      enum: Object.values(CommunicationAudienceKey),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(CommunicationStatus),
      default: CommunicationStatus.QUEUED,
      required: true,
    },
    recipients: { type: Number, default: 0, min: 0 },
    delivery: {
      type: communicationDeliverySchema,
      default: () => ({}),
    },
    queuedAt: { type: Date },
    startedAt: { type: Date },
    sentAt: { type: Date },
    completedAt: { type: Date },
    lastError: { type: String },
    fromName: { type: String, trim: true },
    fromEmail: { type: String, trim: true, lowercase: true },
    replyTo: { type: String, trim: true, lowercase: true },
    provider: { type: String, trim: true },
    test: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

communicationSchema.index({ eventId: 1, createdAt: -1 });
communicationSchema.index({ eventId: 1, status: 1 });

const Communication = mongoose.model<ICommunication>(
  'Communication',
  communicationSchema,
);

export default Communication;