import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { OrganisationRole } from './types';

const OrganisationInvitationSchema = new Schema(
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

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    role: {
      type: String,
      enum: Object.values(OrganisationRole),
      required: true,
    },

    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      required: true,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'],
      default: 'PENDING',
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    acceptedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

OrganisationInvitationSchema.index({
  organisationId: 1,
  organizerId: 1,
  status: 1,
});

OrganisationInvitationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 },
);

export type OrganisationInvitation = InferSchemaType<
  typeof OrganisationInvitationSchema
>;

export const OrganisationInvitation = model(
  'OrganisationInvitation',
  OrganisationInvitationSchema,
);