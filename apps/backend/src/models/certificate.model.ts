import { Schema, model, Document, Types } from 'mongoose';
import { CertificateStatus } from './types';

export interface ICertificate extends Document {
  eventId: Types.ObjectId;
  organizerId?: Types.ObjectId;
  templateId?: Types.ObjectId;
  certificateType: string;
  recipientName: string;
  status: CertificateStatus;
  verificationTokenHash: string;
  verificationToken: string;
  fileUrl?: string;
  issuedAt: Date;
  revokedAt?: Date;
}

const certificateSchema = new Schema<ICertificate>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },

    organizerId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
    },

    templateId: {
      type: Schema.Types.ObjectId,
      ref: 'CertificateTemplate',
    },

    certificateType: {
      type: String,
      required: true,
      trim: true,
    },

    recipientName: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: Object.values(CertificateStatus),
      default: CertificateStatus.ISSUED,
    },

    verificationTokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    verificationToken: {
      type: String,
      required: true,
    },

    fileUrl: {
      type: String,
    },

    issuedAt: {
      type: Date,
      default: Date.now,
    },

    revokedAt: {
      type: Date,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

certificateSchema.index({ eventId: 1, status: 1 });
certificateSchema.index({ organizerId: 1 });

export const Certificate = model<ICertificate>(
  'Certificate',
  certificateSchema,
);