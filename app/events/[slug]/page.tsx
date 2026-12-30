import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import BookEvent from "@/components/BookEvent";
import EventCard from "@/components/EventCard";
import {
  getBookingCount,
  getEventBySlug,
  getSimilarEvents,
} from "@/lib/events";
import { formatEventDateLong } from "@/lib/format";

export const dynamic = "force-dynamic";

type PromiseParams = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PromiseParams): Promise<Metadata> {
  const { slug } = await params;
  try {
    const event = await getEventBySlug(slug);
    if (!event) return { title: "Event Not Found" };
    return {
      title: event.title,
      description: event.description,
      openGraph: {
        title: event.title,
        description: event.description,
        type: "website",
        images: event.image ? [{ url: event.image }] : undefined,
      },
    };
  } catch {
    return { title: "Event" };
  }
}

const EventDetailsItem = ({
  icon,
  label,
}: {
  icon: string;
  label: string;
}) => {
  return (
    <div className="flex flex-row gap-2">
      <Image src={icon} alt="" width={17} height={17} />
      <span>{label}</span>
    </div>
  );
};

const EventDetails = async ({ params }: PromiseParams) => {
  const { slug } = await params;

  let event;
  try {
    event = await getEventBySlug(slug);
  } catch (error) {
    console.error("Failed to load event:", error);
    return (
      <section className="text-center">
        <h1>Event</h1>
        <p className="mt-5">
          Unable to load this event right now. Please try again later.
        </p>
      </section>
    );
  }
  if (!event) notFound();

  const [bookings, similarEvents] = await Promise.all([
    getBookingCount(event.id).catch(() => 0),
    getSimilarEvents(slug).catch(() => []),
  ]);
  const isFull = event.capacity !== undefined && bookings >= event.capacity;

  return (
    <section id="event">
      <div className="header">
        <h1>{event.title}</h1>
        <p>{event.description}</p>
      </div>
      <div className="details">
        <div className="content">
          <Image
            src={event.image}
            alt={event.title}
            width={800}
            height={800}
            className="banner"
          />
          <section className="flex flex-col gap-2">
            <h2>Overview</h2>
            <p>{event.overview}</p>
          </section>
          <section className="flex flex-col gap-2">
            <h2>Event Details</h2>
            <EventDetailsItem
              icon="/icons/calendar.svg"
              label={formatEventDateLong(event.date)}
            />
            <EventDetailsItem icon="/icons/clock.svg" label={event.time} />
            <EventDetailsItem
              icon="/icons/pin.svg"
              label={`${event.venue}, ${event.location}`}
            />
            <EventDetailsItem icon="/icons/mode.svg" label={event.mode} />
            <EventDetailsItem
              icon="/icons/audience.svg"
              label={event.audience}
            />
          </section>
          {event.agenda.length > 0 && (
            <div className="agenda">
              <h2>Agenda</h2>
              <ul>
                {event.agenda.map((item, index) => (
                  <li key={`${index}-${item}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          <section className="flex-col-gap-2">
            <h2>About the Organizer</h2>
            <p>{event.organizer}</p>
          </section>
          {event.tags.length > 0 && (
            <div className="tags flex flex-row flex-wrap gap-1.5">
              {event.tags.map((tag) => (
                <div className="pill" key={tag}>
                  {tag}
                </div>
              ))}
            </div>
          )}
        </div>
        <aside className="booking">
          <div className="signup-card">
            <h2>Book Your Spot</h2>
            {isFull ? (
              <p className="text-sm">
                This event is fully booked ({bookings} attending).
              </p>
            ) : bookings > 0 ? (
              <p className="text-sm">
                Join {bookings} {bookings === 1 ? "other" : "others"}{" "}
                attending this event.
                {event.capacity !== undefined &&
                  ` ${event.capacity - bookings} spots left.`}
              </p>
            ) : (
              <p className="text-sm">
                Be the first to book a spot for this event!
              </p>
            )}
            {!isFull && <BookEvent slug={event.slug} eventId={event.id} />}
          </div>
        </aside>
      </div>

      {similarEvents.length > 0 && (
        <div className="flex w-full flex-col gap-4 pt-20">
          <h2>Similar Events</h2>
          <ul className="events list-none">
            {similarEvents.map((similarEvent) => (
              <li key={similarEvent.slug || similarEvent.id}>
                <EventCard {...similarEvent} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default EventDetails;
