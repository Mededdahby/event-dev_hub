import type { Metadata } from "next";
import EventCard from "@/components/EventCard";
import { queryEvents, type EventDTO } from "@/lib/events";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events",
  description: "Browse upcoming and past developer events.",
};

type SearchParams = Promise<{ q?: string; when?: string }>;

const EventsPage = async ({
  searchParams,
}: {
  searchParams: SearchParams;
}) => {
  const { q, when: whenParam } = await searchParams;
  const when =
    whenParam === "past" || whenParam === "all" ? whenParam : "upcoming";

  let events: EventDTO[] = [];
  let loadError = false;
  try {
    ({ events } = await queryEvents({ search: q, when, limit: 100 }));
  } catch (error) {
    console.error("Failed to load events:", error);
    loadError = true;
  }

  return (
    <section>
      <h1 className="text-center">Events</h1>

      <form
        method="get"
        className="mx-auto mt-10 flex w-full max-w-2xl flex-col gap-3 sm:flex-row"
      >
        <label className="sr-only" htmlFor="q">
          Search by title or tag
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q ?? ""}
          placeholder="Search by title or tag"
          className="bg-dark-200 text-light-100 w-full rounded-[6px] px-4 py-2.5"
        />
        <label className="sr-only" htmlFor="when">
          When
        </label>
        <select
          id="when"
          name="when"
          defaultValue={when}
          className="bg-dark-200 text-light-100 rounded-[6px] px-4 py-2.5"
        >
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
          <option value="all">All</option>
        </select>
        <button
          type="submit"
          className="bg-primary hover:bg-primary/90 cursor-pointer rounded-[6px] px-6 py-2.5 font-semibold text-black"
        >
          Search
        </button>
      </form>

      {loadError ? (
        <p className="mt-10 text-center">
          Unable to load events right now. Please try again later.
        </p>
      ) : events.length === 0 ? (
        <p className="mt-10 text-center">
          {q
            ? `No ${when === "all" ? "" : `${when} `}events match "${q}".`
            : `No ${when === "all" ? "" : `${when} `}events yet.`}
        </p>
      ) : (
        <ul className="events mt-10 list-none">
          {events.map((event) => (
            <li key={event.slug || event.id}>
              <EventCard {...event} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default EventsPage;
