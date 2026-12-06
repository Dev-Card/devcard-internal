import mongoose, { Schema, Document, Types } from 'mongoose';
import { TicketVisibility } from './types';

export interface ITicketType extends Document {
  eventId: Types.ObjectId;
  name: string;
  description: string;
  priceMinor: number;
  currency: string;
  quantity: number;
  soldQuantity: number;
  reservedQuantity: number;
  saleStartAt: Date;
  saleEndAt: Date;
  isActive: boolean;
  visibility: TicketVisibility;
  createdAt: Date;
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
    },
    description: {
      type: String,
      default: '',
    },
    priceMinor: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR', //TODO: Need to add ENUM here 
    },
    quantity: {
      type: Number,
      required: true,
    },
    soldQuantity: {
      type: Number,
      default: 0,
    },
    reservedQuantity: {
      type: Number,
      default: 0,
    },
    saleStartAt: {
      type: Date,
      required: true,
    },
    saleEndAt: {
      type: Date,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    visibility: {
      type: String,
      enum: Object.values(TicketVisibility),
      default: TicketVisibility.PUBLIC,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

ticketTypeSchema.index({ eventId: 1, isActive: 1 });

const TicketType = mongoose.model<ITicketType>(
  'TicketType',
  ticketTypeSchema
);

export default TicketType;