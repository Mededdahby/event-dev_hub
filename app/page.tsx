import ExploreBtn from "@/components/ExploreBtn";
import EventCard from "@/components/EventCard";
import { queryEvents, type EventDTO } from "@/lib/events";

// Events come from the database; never prerender this page at build time.
export const dynamic = "force-dynamic";

const Page = async () => {
  let events: EventDTO[] = [];
  let loadError = false;
  try {
    ({ events } = await queryEvents({ when: "upcoming", limit: 6 }));
  } catch (error) {
    console.error("Failed to load featured events:", error);
    loadError = true;
  }

  return (
    <section>
      <h1 className="text-center">
        The Hub For Every Dev <br /> Event You Can&apos;t Miss
      </h1>
      <p className="mt-5 text-center">
        Find every upcoming event related to tech and development.
      </p>
      <ExploreBtn />
      <div id="events">
        <h2 className="mt-20">Featured Events</h2>
        {loadError ? (
          <p className="mt-5 text-center">
            Unable to load events right now. Please try again later.
          </p>
        ) : events.length === 0 ? (
          <p className="mt-5 text-center">
            No upcoming events yet. Check back soon, or create the first one.
          </p>
        ) : (
          <ul className="events mt-7 list-none">
            {events.map((event) => (
              <li key={event.slug || event.id}>
                <EventCard {...event} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default Page;
