import Link from "next/link";
import Image from "next/image";
import { formatEventDate } from "@/lib/format";

interface Props {
  title: string;
  image: string;
  slug: string;
  location: string;
  date: string;
  time: string;
}

const EventCard = ({ title, image, slug, location, date, time }: Props) => {
  return (
    <Link href={`/events/${slug}`} id="event-card">
      <Image
        src={image}
        alt={title}
        width={420}
        height={300}
        className="poster"
      />

      <div className="flex flex-row gap-2">
        <Image src="/icons/pin.svg" alt="" width={14} height={14} />
        <p>{location}</p>
      </div>

      <div className="datetime">
        <div>
          <Image src="/icons/calendar.svg" alt="" width={14} height={14} />
          <p>{formatEventDate(date)}</p>
        </div>
        <div>
          <Image src="/icons/clock.svg" alt="" width={14} height={14} />
          <p>{time}</p>
        </div>
      </div>
      <p className="title">{title}</p>
    </Link>
  );
};

export default EventCard;
