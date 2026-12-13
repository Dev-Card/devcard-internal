import { Schema, model, Document, Types } from 'mongoose';
import { CertificateTemplateStatus } from './types';


export interface ICertificateTemplate extends Document {
  eventId: Types.ObjectId;
  name: string;
  type: string;
  status: CertificateTemplateStatus;
  createdAt: Date;
}

const certificateTemplateSchema = new Schema<ICertificateTemplate>(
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

    type: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: Object.values(CertificateTemplateStatus),
      default: CertificateTemplateStatus.ACTIVE,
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

certificateTemplateSchema.index({ eventId: 1 });

export const CertificateTemplate = model<ICertificateTemplate>(
  'CertificateTemplate',
  certificateTemplateSchema,
);