import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { DomainStatus } from './types';

export interface ICustomDomain {
  organisationId: Types.ObjectId;
  domain: string;
  status: DomainStatus;
  verificationRecord: string;
  verifiedAt?: Date | null;
  createdAt: Date;
}

const CustomDomainSchema = new Schema(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
    },

    domain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    status: {
      type: String,
      enum: Object.values(DomainStatus),
      default: DomainStatus.PENDING,
      required: true,
    },

    verificationRecord: {
      type: String,
      required: true,
    },

    verifiedAt: {
      type: Date,
      default: null,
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

CustomDomainSchema.index({ organisationId: 1 });

export type CustomDomain = InferSchemaType<typeof CustomDomainSchema>;

export const CustomDomain = model(
  'CustomDomain',
  CustomDomainSchema,
);