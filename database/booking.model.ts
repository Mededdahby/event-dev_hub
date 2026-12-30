import mongoose, { Document, Model, Schema, Types } from "mongoose";
import { Event } from "./event.model";
import { isValidEmail } from "@/lib/validation";

export interface BookingDocument extends Document {
  eventId: Types.ObjectId;
  email: string;
  slug?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<BookingDocument>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      validate: (value: string) => isValidEmail(value),
    },
    slug: {
      type: String,
      required: false,
    },
  },
  { timestamps: true },
);

// One booking per email per event.
// Note: if the existing collection already contains duplicates, MongoDB
// will refuse to build this index until they are removed.
bookingSchema.index({ eventId: 1, email: 1 }, { unique: true });

bookingSchema.pre("save", async function () {
  // Ensure the referenced event exists before saving the booking.
  const eventExists = await Event.exists({ _id: this.eventId });
  if (!eventExists) {
    throw new Error("Referenced event does not exist.");
  }
});

export const Booking: Model<BookingDocument> =
  mongoose.models.Booking ??
  mongoose.model<BookingDocument>("Booking", bookingSchema);
