import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { OrganisationRole } from './types';

const OrganisationJoinRequestSchema = new Schema(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
    },

    organizerId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      required: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    requestedRole: {
      type: String,
      enum: Object.values(OrganisationRole),
      required: true,
    },

    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      required: true,
    },

    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

OrganisationJoinRequestSchema.index({
  organisationId: 1,
  organizerId: 1,
  status: 1,
});

export type OrganisationJoinRequest = InferSchemaType<
  typeof OrganisationJoinRequestSchema
>;

export const OrganisationJoinRequest = model(
  'OrganisationJoinRequest',
  OrganisationJoinRequestSchema,
);