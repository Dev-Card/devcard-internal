import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IOrderItem extends Document {
  orderId: Types.ObjectId;
  ticketTypeId: Types.ObjectId;
  ticketTypeName: string;
  quantity: number;
  unitPriceMinor: number;
  totalMinor: number;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    ticketTypeId: {
      type: Schema.Types.ObjectId,
      ref: 'TicketType',
      required: true,
    },
    ticketTypeName: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    unitPriceMinor: {
      type: Number,
      required: true,
    },
    totalMinor: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

orderItemSchema.index({ orderId: 1 });

const OrderItem = mongoose.model<IOrderItem>(
  'OrderItem',
  orderItemSchema
);

export default OrderItem;