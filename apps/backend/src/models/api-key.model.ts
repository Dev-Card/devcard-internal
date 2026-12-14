import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { ApiKeyStatus } from './types';

const ApiKeySchema = new Schema(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    keyHash: {
      type: String,
      required: true,
      unique: true,
    },
    keyPreview: {
      type: String,
      required: true,
    },
    scopes: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: Object.values(ApiKeyStatus),
      default: ApiKeyStatus.ACTIVE,
      required: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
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

ApiKeySchema.index({ organisationId: 1, status: 1 });

export type ApiKey = InferSchemaType<typeof ApiKeySchema>;

export const ApiKey = model('ApiKey', ApiKeySchema);