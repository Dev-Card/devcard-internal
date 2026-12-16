
import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAgendaTrack extends Document {
  eventId: Types.ObjectId;
  name: string;
  description: string;
  color: string;
  day?: string;
  createdAt: Date;
  updatedAt: Date;
}

const agendaTrackSchema = new Schema<IAgendaTrack>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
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

    color: {
      type: String,
      default: '#20a67a',
      trim: true,
    },

    day: {
      type: String,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

agendaTrackSchema.index({ eventId: 1, name: 1, day: 1 });

const AgendaTrack = mongoose.model<IAgendaTrack>(
  'AgendaTrack',
  agendaTrackSchema,
);

export default AgendaTrack;
