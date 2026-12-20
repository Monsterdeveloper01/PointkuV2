import { redirect } from "next/navigation";

export default async function TicketEventRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/events/${id}/beli-tiket`);
}
