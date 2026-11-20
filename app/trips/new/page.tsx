import { redirect } from "next/navigation";

/** Trips are now started from Explore (multi-stop, weather & budget guidance). */
export default async function NewTripPage({ searchParams }: { searchParams: Promise<{ destination?: string }> }) {
  const { destination } = await searchParams;
  redirect(destination ? `/explore?destination=${encodeURIComponent(destination)}` : "/explore");
}
