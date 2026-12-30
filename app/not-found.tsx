import Link from "next/link";

export default function NotFound() {
  return (
    <section className="flex flex-col items-center gap-5 text-center">
      <h1>Page Not Found</h1>
      <p>The page or event you are looking for does not exist.</p>
      <Link href="/events" className="text-blue underline">
        Browse events
      </Link>
    </section>
  );
}
