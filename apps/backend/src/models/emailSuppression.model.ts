import mongoose, { Schema, Document, Types } from 'mongoose';

export enum EmailSuppressionScope {
  EVENT = 'EVENT',
  ORGANISATION = 'ORGANISATION',
}

export interface IEmailSuppression extends Document {
  eventId: Types.ObjectId | null;
  email: string;
  emailKey: string;
  reason: 'UNSUBSCRIBED';
  scope: EmailSuppressionScope;
  sourceCommunicationId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const emailSuppressionSchema = new Schema<IEmailSuppression>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },
    email: {
      type: String,
      required: true,
      trim: true,
    },
    emailKey: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    reason: {
      type: String,
      enum: ['UNSUBSCRIBED'],
      default: 'UNSUBSCRIBED',
      required: true,
    },
    scope: {
      type: String,
      enum: Object.values(EmailSuppressionScope),
      required: true,
    },
    sourceCommunicationId: {
      type: Schema.Types.ObjectId,
      ref: 'Communication',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

emailSuppressionSchema.index(
  { eventId: 1, emailKey: 1, scope: 1 },
  { unique: true },
);

const EmailSuppression = mongoose.model<IEmailSuppression>(
  'EmailSuppression',
  emailSuppressionSchema,
);

export default EmailSuppression;