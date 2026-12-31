"use server";
import { getSimilarEvents, type EventDTO } from "@/lib/events";

export const GetSimilarEvents = async ({
  slug,
}: {
  slug: string;
}): Promise<EventDTO[]> => {
  try {
    return await getSimilarEvents(slug);
  } catch {
    return [];
  }
};
