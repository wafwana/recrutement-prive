import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import PresentationDisclosureQueue from "@/components/admin/PresentationDisclosureQueue";

export default async function PresentationDisclosurePage() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || (role !== "OWNER" && role !== "ADMIN")) redirect("/connexion");
  if (!(await hasPermission(userId, role, "PRESENTATIONS_MANAGE"))) {
    redirect(role === "ADMIN" ? "/espace/admin" : "/espace/owner");
  }

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))] md:py-20">
      <PresentationDisclosureQueue />
    </section>
  );
}
