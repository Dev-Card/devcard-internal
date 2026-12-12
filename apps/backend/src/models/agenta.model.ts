import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAgenda extends Document {
  eventId: Types.ObjectId;
  title: string;
  description: string;
  startTime: Date;
  endTime: Date;
  location: string;
  speakerIds: Types.ObjectId[];
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const agendaSchema = new Schema<IAgenda>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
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

    startTime: {
      type: Date,
      required: true,
    },

    endTime: {
      type: Date,
      required: true,
    },

    location: {
      type: String,
      default: '',
      trim: true,
    },

    speakerIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Speaker',
      },
    ],

    order: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

agendaSchema.index({ eventId: 1, startTime: 1 });
agendaSchema.index({ eventId: 1, order: 1 });

const Agenda = mongoose.model<IAgenda>('Agenda', agendaSchema);

export default Agenda;