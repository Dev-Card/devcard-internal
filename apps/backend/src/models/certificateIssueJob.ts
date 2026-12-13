import { Schema, model, Document, Types } from 'mongoose';
import { CertificateAudience, CertificateJobStatus } from './types';

export interface ICertificateIssueJob extends Document {
  eventId: Types.ObjectId;
  templateId: Types.ObjectId;
  status: CertificateJobStatus;
  audience: CertificateAudience; 
  total: number;
  issued: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const certificateIssueJobSchema = new Schema<ICertificateIssueJob>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },

    templateId: {
      type: Schema.Types.ObjectId,
      ref: 'CertificateTemplate',
      required: true,
    },

    status: {
      type: String,
      enum: Object.values(CertificateJobStatus),
      default: CertificateJobStatus.QUEUED,
    },

    audience: {
      type: String,
      enum: Object.values(CertificateAudience),
      default: CertificateAudience.ALL_REGISTERED,
    },

    total: {
      type: Number,
      default: 0,
      min: 0,
    },

    issued: {
      type: Number,
      default: 0,
      min: 0,
    },

    error: {
      type: String,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

certificateIssueJobSchema.index({ eventId: 1, createdAt: -1 });

export const CertificateIssueJob = model<ICertificateIssueJob>(
  'CertificateIssueJob',
  certificateIssueJobSchema,
);