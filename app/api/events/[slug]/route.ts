import { NextRequest, NextResponse } from "next/server";

import { Event } from "@/database/event.model";
import { Booking } from "@/database/booking.model";
import { connectToDatabase } from "@/lib/mongodb";
import { isAdminAuthorized } from "@/lib/admin";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { makeUniqueSlug, validateEventPatch } from "@/lib/validation";
import {
  configureCloudinary,
  deleteImage,
  publicIdFromUrl,
  uploadImage,
} from "@/lib/cloudinary";

type RouteParams = {
  params: Promise<{ slug: string }>;
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function GET(_req: NextRequest, { params }: RouteParams) {
  try {
    await connectToDatabase();
    const { slug } = await params;

    const event = await Event.findOne({ slug }).lean();
    if (!event) {
      return NextResponse.json({ message: "Event not found" }, { status: 404 });
    }
    return NextResponse.json(
      { message: "Event fetched successfully", event },
      { status: 200 },
    );
  } catch (e) {
    console.error("Failed to fetch event:", e);
    return NextResponse.json(
      { message: "Failed to fetch event" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  if (!isAdminAuthorized(req.headers)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const limit = rateLimit(`update-event:${clientIp(req.headers)}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { message: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const { slug } = await params;

  // Accept JSON or multipart form data (the latter may carry a new image).
  const raw: Record<string, unknown> = {};
  let imageFile: File | null = null;
  const contentType = req.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      for (const [key, value] of formData.entries()) {
        if (key === "image" && value instanceof File && value.size > 0) {
          imageFile = value;
        } else if (typeof value === "string") {
          raw[key] = value;
        }
      }
    } else {
      const body: unknown = await req.json();
      if (typeof body !== "object" || body === null) {
        return NextResponse.json(
          { message: "Expected a JSON object" },
          { status: 400 },
        );
      }
      Object.assign(raw, body);
    }
  } catch {
    return NextResponse.json({ message: "Invalid request body" }, { status: 400 });
  }

  const validation = validateEventPatch(raw);
  if (!validation.ok && !(imageFile && Object.keys(raw).length === 0)) {
    return NextResponse.json(
      { message: "Invalid event data", errors: validation.errors },
      { status: 400 },
    );
  }

  if (imageFile) {
    if (!imageFile.type.startsWith("image/")) {
      return NextResponse.json(
        { message: "Image must be an image file" },
        { status: 400 },
      );
    }
    if (imageFile.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { message: "Image must be 5MB or smaller" },
        { status: 400 },
      );
    }
    if (!configureCloudinary()) {
      return NextResponse.json(
        { message: "Image upload is not configured on the server" },
        { status: 503 },
      );
    }
  }

  let uploadedPublicId: string | undefined;
  try {
    await connectToDatabase();
    const event = await Event.findOne({ slug });
    if (!event) {
      return NextResponse.json({ message: "Event not found" }, { status: 404 });
    }

    if (validation.ok) {
      Object.assign(event, validation.data);
      // A title change regenerates a unique slug.
      if (validation.data.title && validation.data.title !== undefined) {
        const newSlug = await makeUniqueSlug(
          validation.data.title,
          async (s) =>
            s !== event.slug && Boolean(await Event.exists({ slug: s })),
        );
        event.slug = newSlug;
      }
    }

    let oldPublicId: string | undefined;
    if (imageFile) {
      const uploaded = await uploadImage(
        Buffer.from(await imageFile.arrayBuffer()),
      );
      uploadedPublicId = uploaded.publicId;
      oldPublicId = event.imagePublicId ?? publicIdFromUrl(event.image);
      event.image = uploaded.secureUrl;
      event.imagePublicId = uploaded.publicId;
    }

    await event.save();
    if (oldPublicId && oldPublicId !== uploadedPublicId) {
      await deleteImage(oldPublicId);
    }
    if (event.slug !== slug) {
      await Booking.updateMany({ eventId: event._id }, { slug: event.slug });
    }

    return NextResponse.json(
      { message: "Event updated successfully", event },
      { status: 200 },
    );
  } catch (e) {
    await deleteImage(uploadedPublicId);
    if (
      typeof e === "object" &&
      e !== null &&
      "code" in e &&
      (e as { code?: unknown }).code === 11000
    ) {
      return NextResponse.json(
        { message: "An event with this slug already exists" },
        { status: 409 },
      );
    }
    console.error("Event update failed:", e);
    return NextResponse.json(
      { message: "Event update failed" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  if (!isAdminAuthorized(req.headers)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const limit = rateLimit(`delete-event:${clientIp(req.headers)}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { message: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  try {
    await connectToDatabase();
    const { slug } = await params;
    const event = await Event.findOne({ slug });
    if (!event) {
      return NextResponse.json({ message: "Event not found" }, { status: 404 });
    }
    await Booking.deleteMany({ eventId: event._id });
    await event.deleteOne();
    await deleteImage(event.imagePublicId ?? publicIdFromUrl(event.image));
    return NextResponse.json(
      { message: "Event deleted successfully" },
      { status: 200 },
    );
  } catch (e) {
    console.error("Event deletion failed:", e);
    return NextResponse.json(
      { message: "Event deletion failed" },
      { status: 500 },
    );
  }
}
