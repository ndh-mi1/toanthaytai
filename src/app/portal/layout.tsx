import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Server-side guard: chỉ student (từ public.users) mới vào /portal.
 * Staff → /admin. Không tin user_metadata.
 */
export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/portal");
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profile?.role;
  if (role === "admin" || role === "ta") {
    redirect("/admin");
  }
  if (role !== "student") {
    redirect("/login");
  }

  return <>{children}</>;
}
