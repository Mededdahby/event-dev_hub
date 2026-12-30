import type { Metadata } from "next";
import CreateEventForm from "@/components/CreateEventForm";

export const metadata: Metadata = {
  title: "Create Event",
  description: "Publish a new developer event.",
};

const CreateEventPage = () => {
  return (
    <section>
      <h1 className="text-center">Create Event</h1>
      <p className="mt-5 text-center">
        Publish a conference, meetup or hackathon for other developers.
      </p>
      <div className="mt-10">
        <CreateEventForm />
      </div>
    </section>
  );
};

export default CreateEventPage;
