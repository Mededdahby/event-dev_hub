import { connectToDatabase } from "@/lib/mongodb";
import { Event } from "@/database/event.model";
import { Booking } from "@/database/booking.model";
import { todayIso } from "@/lib/format";

/** Plain, serializable event shape used by pages and components. */
export interface EventDTO {
  id: string;
  title: string;
  slug: string;
  description: string;
  overview: string;
  image: string;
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
}

type LeanEvent = {
  _id: unknown;
  title: string;
  slug?: string;
  description: string;
  overview: string;
  image: string;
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
};

export function toEventDTO(event: LeanEvent): EventDTO {
  return {
    id: String(event._id),
    title: event.title,
    slug: event.slug ?? "",
    description: event.description,
    overview: event.overview,
    image: event.image,
    venue: event.venue,
    location: event.location,
    date: event.date,
    time: event.time,
    mode: event.mode,
    audience: event.audience,
    agenda: event.agenda ?? [],
    organizer: event.organizer,
    tags: event.tags ?? [],
    capacity: event.capacity,
  };
}

export interface EventsQuery {
  search?: string;
  when?: "upcoming" | "past" | "all";
  limit?: number;
  offset?: number;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Query events directly from Mongo (server components use this instead of
 * fetching their own API). Throws when the database is unreachable so the
 * caller can render an error state.
 */
export async function queryEvents({
  search,
  when = "all",
  limit = 50,
  offset = 0,
}: EventsQuery = {}): Promise<{ events: EventDTO[]; total: number }> {
  await connectToDatabase();
  const filter: Record<string, unknown> = {};
  if (when === "upcoming") filter.date = { $gte: todayIso() };
  if (when === "past") filter.date = { $lt: todayIso() };
  if (search?.trim()) {
    const pattern = new RegExp(escapeRegExp(search.trim()), "i");
    filter.$or = [{ title: pattern }, { tags: pattern }];
  }
  const sort: Record<string, 1 | -1> =
    when === "past" ? { date: -1 } : { date: 1 };
  const [docs, total] = await Promise.all([
    Event.find(filter).sort(sort).skip(offset).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);
  return { events: docs.map((doc) => toEventDTO(doc as LeanEvent)), total };
}

export async function getEventBySlug(
  slug: string,
): Promise<EventDTO | null> {
  await connectToDatabase();
  const doc = await Event.findOne({ slug }).lean();
  return doc ? toEventDTO(doc as LeanEvent) : null;
}

export async function getBookingCount(eventId: string): Promise<number> {
  await connectToDatabase();
  return Booking.countDocuments({ eventId });
}

export async function getSimilarEvents(slug: string): Promise<EventDTO[]> {
  await connectToDatabase();
  const event = await Event.findOne({ slug }).lean();
  if (!event || !event.tags?.length) return [];
  const base = { _id: { $ne: event._id }, tags: { $in: event.tags } };
  const upcoming = await Event.find({ ...base, date: { $gte: todayIso() } })
    .sort({ date: 1 })
    .limit(3)
    .lean();
  const docs =
    upcoming.length > 0
      ? upcoming
      : await Event.find(base).sort({ date: -1 }).limit(3).lean();
  return docs.map((doc) => toEventDTO(doc as LeanEvent));
}
