import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const LocalisationSettingsSchema = new Schema(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
    },
    defaultLocale: {
      type: String,
      default: 'en-IN',
      required: true,
      trim: true,
    },
    enabledLocales: {
      type: [String],
      default: ['en-IN'],
      required: true,
    },
    autoTranslate: {
      type: Boolean,
      default: false,
      required: true,
    },
  },
  {
    timestamps: {
      createdAt: false,
      updatedAt: true,
    },
    versionKey: false,
  },
);

LocalisationSettingsSchema.index({ organisationId: 1 }, { unique: true });

export type LocalisationSettings = InferSchemaType<
  typeof LocalisationSettingsSchema
>;

export const LocalisationSettings = model(
  'LocalisationSettings',
  LocalisationSettingsSchema,
);