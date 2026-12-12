import mongoose, { Schema, Document, Types } from 'mongoose';
import { TicketTypeVisibility } from './types';

export interface ITicketType extends Document {
  eventId: Types.ObjectId;
  name: string;
  description: string;
  priceMinor: number;
  quantity: number;
  soldCount: number;
  perks: string[];
  isActive: boolean;
  visibility: TicketTypeVisibility;
  salesStartAt?: Date;
  salesEndAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  category: string; 
}

const ticketTypeSchema = new Schema<ITicketType>(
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
    priceMinor: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    perks: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    visibility: {
      type: String,
      enum: Object.values(TicketTypeVisibility),
      default: TicketTypeVisibility.PUBLIC,
    },
    salesStartAt: {
      type: Date,
    },
    salesEndAt: {
      type: Date,
    },
    category: {
        type: String,
        required: true,
        trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

ticketTypeSchema.index({ eventId: 1, isActive: 1 });
ticketTypeSchema.index({ eventId: 1, name: 1 }, { unique: true });

const TicketType = mongoose.model<ITicketType>(
  'TicketType',
  ticketTypeSchema
);

export default TicketType;