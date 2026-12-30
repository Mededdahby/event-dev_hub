import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { Event } from "@/database/event.model";
import { isAdminAuthorized } from "@/lib/admin";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { makeUniqueSlug, validateEventInput } from "@/lib/validation";
import {
  configureCloudinary,
  deleteImage,
  uploadImage,
} from "@/lib/cloudinary";
import { todayIso } from "@/lib/format";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function badRequest(message: string, errors?: string[]) {
  return NextResponse.json({ message, errors }, { status: 400 });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req.headers)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const limit = rateLimit(`create-event:${clientIp(req.headers)}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { message: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return badRequest("Expected multipart form data");
  }

  // Whitelist fields only — never spread raw form data into the model.
  const raw: Record<string, unknown> = {};
  for (const field of [
    "title",
    "description",
    "overview",
    "venue",
    "location",
    "date",
    "time",
    "mode",
    "audience",
    "organizer",
    "tags",
    "agenda",
    "capacity",
  ]) {
    const value = formData.get(field);
    if (value !== null) raw[field] = value;
  }

  // Validate everything BEFORE uploading anything.
  const validation = validateEventInput(raw);
  if (!validation.ok) {
    return badRequest("Invalid event data", validation.errors);
  }

  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return badRequest("Image file is required");
  }
  if (!file.type.startsWith("image/")) {
    return badRequest("Image must be an image file");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return badRequest("Image must be 5MB or smaller");
  }
  if (!configureCloudinary()) {
    return NextResponse.json(
      { message: "Image upload is not configured on the server" },
      { status: 503 },
    );
  }

  let uploadedPublicId: string | undefined;
  try {
    await connectToDatabase();

    const slug = await makeUniqueSlug(validation.data.title, async (s) =>
      Boolean(await Event.exists({ slug: s })),
    );

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadImage(buffer);
    uploadedPublicId = uploaded.publicId;

    const createdEvent = await Event.create({
      ...validation.data,
      slug,
      image: uploaded.secureUrl,
      imagePublicId: uploaded.publicId,
    });

    return NextResponse.json(
      { message: "Event created successfully", event: createdEvent },
      { status: 201 },
    );
  } catch (e) {
    // Do not leave an orphan image behind when creation fails.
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
    console.error("Event creation failed:", e);
    return NextResponse.json(
      { message: "Event creation failed" },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();

    const params = req.nextUrl.searchParams;
    const limitParam = Number.parseInt(params.get("limit") ?? "", 10);
    const offsetParam = Number.parseInt(params.get("offset") ?? "", 10);
    const limit = Number.isNaN(limitParam)
      ? 50
      : Math.min(100, Math.max(1, limitParam));
    const offset = Number.isNaN(offsetParam) ? 0 : Math.max(0, offsetParam);
    const upcoming = params.get("upcoming") === "1" || params.get("upcoming") === "true";

    const filter = upcoming ? { date: { $gte: todayIso() } } : {};
    const [events, total] = await Promise.all([
      Event.find(filter)
        .sort(upcoming ? { date: 1 } : { createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      Event.countDocuments(filter),
    ]);

    return NextResponse.json(
      { message: "Events fetched successfully", events, total, limit, offset },
      { status: 200 },
    );
  } catch (e) {
    console.error("Failed to fetch events:", e);
    return NextResponse.json(
      { message: "Failed to fetch events" },
      { status: 500 },
    );
  }
}
