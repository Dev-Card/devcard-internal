import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IWorkshopRegistration extends Document {
  workshopId: Types.ObjectId;
  eventId: Types.ObjectId;
  ownerUserId?: Types.ObjectId;

  holderName: string;
  holderEmail: string;
  phone: string;

  status: string;

  createdAt: Date;
  updatedAt: Date;
}

const workshopRegistrationSchema = new Schema<IWorkshopRegistration>(
  {
    workshopId: {
      type: Schema.Types.ObjectId,
      ref: 'Workshop',
      required: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    ownerUserId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
    },
    holderName: {
      type: String,
      required: true,
    },
    holderEmail: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['CONFIRMED', 'CANCELLED'],
      default: 'CONFIRMED',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

workshopRegistrationSchema.index(
  { workshopId: 1, ownerUserId: 1 },
  { unique: true }
);

workshopRegistrationSchema.index({ eventId: 1 });

const WorkshopRegistration = mongoose.model<IWorkshopRegistration>(
  'WorkshopRegistration',
  workshopRegistrationSchema
);

export default WorkshopRegistration;