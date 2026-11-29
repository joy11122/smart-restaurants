import { InvitationAcceptForm } from "./invitation-accept-form";
export default async function AcceptInvitationPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const params = await searchParams;
  return <InvitationAcceptForm token={params.token ?? ""} />;
}
