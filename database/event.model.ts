import mongoose, { Document, Model, Schema } from "mongoose";
import {
  EVENT_MODES,
  normalizeDate,
  normalizeMode,
  normalizeTime,
  slugify,
} from "@/lib/validation";

export interface EventDocument extends Document {
  title: string;
  slug: string;
  description: string;
  overview: string;
  image: string;
  imagePublicId?: string;
  venue: string;
  location: string;
  date: string;
  time: string;
  mode: string;
  audience: string;
  agenda: string[];
  organizer: string;
  tags: string[];
  capacity?: number;
  createdAt: Date;
  updatedAt: Date;
}

const isNonEmptyString = (value: string): boolean =>
  typeof value === "string" && value.trim().length > 0;

const isNonEmptyStringArray = (value: string[]): boolean =>
  Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString);

const requiredString = {
  type: String,
  required: true,
  trim: true,
  validate: isNonEmptyString,
};

const eventSchema = new Schema<EventDocument>(
  {
    title: requiredString,
    slug: { type: String, unique: true, sparse: true, index: true },
    description: requiredString,
    overview: requiredString,
    image: requiredString,
    imagePublicId: { type: String },
    venue: requiredString,
    location: requiredString,
    // Stored as an ISO string ("2026-03-14" or a full timestamp) so it
    // sorts lexicographically and existing documents keep working.
    date: {
      ...requiredString,
      validate: (value: string) => normalizeDate(value) !== null,
    },
    time: {
      ...requiredString,
      validate: (value: string) => normalizeTime(value) !== null,
    },
    mode: {
      type: String,
      required: true,
      trim: true,
      // Accept legacy spellings ("Online", "in-person", ...) and store
      // the canonical lowercase value.
      set: (value: string) => normalizeMode(value) ?? value,
      validate: (value: string) =>
        (EVENT_MODES as readonly string[]).includes(value),
    },
    audience: requiredString,
    agenda: {
      type: [String],
      required: true,
      validate: isNonEmptyStringArray,
    },
    organizer: requiredString,
    tags: {
      type: [String],
      required: true,
      validate: isNonEmptyStringArray,
    },
    capacity: {
      type: Number,
      required: false,
      min: 1,
      validate: (value: number) => Number.isInteger(value),
    },
  },
  { timestamps: true },
);

eventSchema.pre("save", function () {
  // The API assigns a unique slug explicitly; only fill one in when missing
  // so a title edit never silently changes an existing URL.
  if (!this.slug) {
    this.slug = slugify(this.title);
  }
  const date = normalizeDate(this.date);
  if (!date) throw new Error("Invalid date format.");
  this.date = date;
  const time = normalizeTime(this.time);
  if (!time) throw new Error("Invalid time format.");
  this.time = time;
});

export const Event: Model<EventDocument> =
  mongoose.models.Event ?? mongoose.model<EventDocument>("Event", eventSchema);
