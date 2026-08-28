import { createClient } from "@/lib/supabase/server";
import type { RoleName } from "@/types/domain";

export async function getCurrentUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", user.id);

  const roles = (roleRows ?? []).map((r: any) => r.roles.name) as RoleName[];

  return { authUser: user, profile, roles };
}

export function hasRole(roles: RoleName[], role: RoleName) {
  return roles.includes(role);
}

export function isStaff(roles: RoleName[]) {
  return roles.some((r) => r === "technician" || r === "manager" || r === "admin");
}
