import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const AuditLogSchema = new Schema(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      default: null,
    },
    actorName: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    entityType: {
      type: String,
      required: true,
      trim: true,
    },
    entityId: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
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

AuditLogSchema.index({ organisationId: 1, createdAt: -1 });
AuditLogSchema.index({ eventId: 1, createdAt: -1 });

export type AuditLog = InferSchemaType<typeof AuditLogSchema>;

export const AuditLog = model('AuditLog', AuditLogSchema);