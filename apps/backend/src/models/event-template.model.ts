import { Schema, model, Types, type InferSchemaType } from 'mongoose';

export interface IEventTemplate {
  organisationId: Types.ObjectId;
  name: string;
  description: string;
  eventCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const EventTemplateSchema = new Schema(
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

    description: {
      type: String,
      default: '',
      trim: true,
    },

    eventCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

EventTemplateSchema.index({ organisationId: 1 });

export type EventTemplate = InferSchemaType<typeof EventTemplateSchema>;

export const EventTemplate = model(
  'EventTemplate',
  EventTemplateSchema,
);