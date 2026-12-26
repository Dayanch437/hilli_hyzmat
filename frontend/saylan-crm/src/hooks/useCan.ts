import { can, Permission } from "@/lib/access";
import { useAuthStore } from "@/store/authStore";

/** True when the signed-in person holds the right. No `permission` means nothing is needed. */
export function useCan(permission?: Permission): boolean {
  const user = useAuthStore((s) => s.user);
  return !permission || can(user, permission);
}
