import mongoose, { Schema, Document, Types } from 'mongoose';
import { TicketStatus } from './types';

export interface ITicket extends Document {
  ticketNumber: string;
  eventId: Types.ObjectId;
  registrationId: Types.ObjectId;
  ticketTypeId?: Types.ObjectId;
  ticketTypeName: string;
  status: TicketStatus;
  qrTokenHash: string;
  qrTokenEncrypted: string;
  holderName: string;
  holderEmail: string; 
  issuedAt: Date;
  checkedInAt?: Date;
  revokedAt?: Date;
  orderId?: Types.ObjectId;
  orderItemId: Types.ObjectId;
}

const ticketSchema = new Schema<ITicket>(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: 'Registration',
      required: true,
      unique: true,
    },
    ticketTypeId: {
      type: Schema.Types.ObjectId,
      ref: 'TicketType',
    },
    orderItemId: {
      type: Schema.Types.ObjectId,
      ref: 'OrderItem',
    },
    ticketTypeName: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(TicketStatus),
      default: TicketStatus.ACTIVE,
    },
    qrTokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    qrTokenEncrypted: {
      type: String,
      required: true,
    },
    holderName: {
      type: String,
      required: true,
    },
    holderEmail: {
      type: String,
      required: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    checkedInAt: Date,
    revokedAt: Date,
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

ticketSchema.index({ eventId: 1, status: 1 });

const Ticket = mongoose.model<ITicket>('Ticket', ticketSchema);

export default Ticket;