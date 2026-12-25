import { QueryClient } from "@tanstack/react-query";

/**
 * Shared TanStack QueryClient singleton so logout, 401 session expiry,
 * and RBAC revocation always wipe cached user data from memory.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
    },
  },
});
