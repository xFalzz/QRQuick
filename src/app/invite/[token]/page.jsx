import { headers } from "next/headers";
import AcceptInviteClient from "@/features/workspaces/AcceptInviteClient";
import { getServerSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Accept Workspace Invitation | QRQuick",
    robots: { index: false, follow: false },
};

export default async function InvitePage({ params }) {
    const { token } = await params;
    const session = await getServerSession(await headers());
    return <AcceptInviteClient token={token} signedInEmail={session?.user?.email || null} />;
}
