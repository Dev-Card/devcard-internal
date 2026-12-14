import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IWorkshop extends Document {
  eventId: Types.ObjectId;
  createdBy: Types.ObjectId;
  organiserId: Types.ObjectId; 
  title: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  room: string;
  capacity: number;
  registeredCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const workshopSchema = new Schema<IWorkshop>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      required: true,
    },
    organiserId: {
      type: Schema.Types.ObjectId,
      ref: 'Organizer', 
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    room: {
      type: String,
      required: true,
      trim: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    registeredCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

workshopSchema.index({ eventId: 1 });
workshopSchema.index({ eventId: 1, startsAt: 1 });

const Workshop = mongoose.model<IWorkshop>('Workshop', workshopSchema);

export default Workshop;