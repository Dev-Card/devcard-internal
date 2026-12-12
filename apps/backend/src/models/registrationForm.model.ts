import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRegistrationForm extends Document {
  eventId: Types.ObjectId;

  fields: {
    name: string;
    label: string;
    required: boolean;
    placeholder: string;
    order: number;
  }[];

  consentRequired: boolean;
  consentLabel: string;

  createdAt: Date;
  updatedAt: Date;
}

const registrationFormSchema = new Schema<IRegistrationForm>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      unique: true,
    },
    fields: [
      {
        name: {
          type: String,
          required: true,
          trim: true,
        },
        label: {
          type: String,
          required: true,
          trim: true,
        },
        required: {
          type: Boolean,
          default: false,
        },
        placeholder: {
          type: String,
          default: '',
        },
        order: {
          type: Number,
          required: true,
        },
      },
    ],

    consentRequired: {
      type: Boolean,
      default: true,
    },

    consentLabel: {
      type: String,
      default: 'I agree to the event terms and privacy policy.',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const RegistrationForm = mongoose.model<IRegistrationForm>(
  'RegistrationForm',
  registrationFormSchema
);

export default RegistrationForm;