"use server";
import { headers } from "next/headers";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { Booking } from "@/database";
import { Event } from "@/database/event.model";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type BookingResult =
  | { status: "success"; message: string }
  | { status: "already-booked"; message: string }
  | { status: "full"; message: string }
  | { status: "error"; message: string };

export const BookEventAction = async ({
  eventId,
  email,
}: {
  eventId: string;
  /** Kept for call-site compatibility; the slug is derived from the event. */
  slug?: string;
  email: string;
}): Promise<BookingResult> => {
  if (!isValidEmail(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (!mongoose.isValidObjectId(eventId)) {
    return { status: "error", message: "This event could not be found." };
  }

  const ip = clientIp(await headers());
  const limit = rateLimit(`booking:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many booking attempts. Try again in ${limit.retryAfterSeconds}s.`,
    };
  }

  try {
    await connectToDatabase();
    const event = await Event.findById(eventId).lean();
    if (!event) {
      return { status: "error", message: "This event could not be found." };
    }

    const normalizedEmail = normalizeEmail(email);

    const existing = await Booking.exists({
      eventId: event._id,
      email: normalizedEmail,
    });
    if (existing) {
      return {
        status: "already-booked",
        message: "This email is already booked for this event.",
      };
    }

    if (event.capacity) {
      const count = await Booking.countDocuments({ eventId: event._id });
      if (count >= event.capacity) {
        return {
          status: "full",
          message: "This event is fully booked.",
        };
      }
    }

    await Booking.create({
      eventId: event._id,
      email: normalizedEmail,
      slug: event.slug,
    });
    return { status: "success", message: "You're booked. See you there!" };
  } catch (error) {
    // Unique index race: two simultaneous bookings with the same email.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    ) {
      return {
        status: "already-booked",
        message: "This email is already booked for this event.",
      };
    }
    console.error("Booking failed:", error);
    return {
      status: "error",
      message: "Failed to book this event. Please try again.",
    };
  }
};
