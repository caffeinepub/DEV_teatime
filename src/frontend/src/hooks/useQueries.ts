import { createActor } from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * List the authenticated user's saved friend email addresses.
 * Persists per user across sessions via backend storage.
 */
export function useListFriends() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<string[]>({
    queryKey: ["friends"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listFriends();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * Add a friend email address to the user's list.
 * Returns the updated list of friends.
 */
export function useAddFriend() {
  const queryClient = useQueryClient();
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (email: string) => {
      if (!actor) throw new Error("Actor not ready");
      return actor.addFriend(email);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<string[]>(["friends"], updated);
    },
  });
}

/**
 * Remove a friend email address from the user's list.
 * Returns the updated list of friends.
 */
export function useRemoveFriend() {
  const queryClient = useQueryClient();
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (email: string) => {
      if (!actor) throw new Error("Actor not ready");
      return actor.removeFriend(email);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<string[]>(["friends"], updated);
    },
  });
}

/**
 * Send the fixed tea-time invitation to ALL friends in one click.
 * Returns { __kind__: "ok" } on success or { __kind__: "err", err } on failure.
 */
export function useSendTeaTime() {
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Actor not ready");
      return actor.sendTeaTime();
    },
  });
}

/**
 * Store the user's Google OAuth access token on the backend (per-Principal)
 * so the canister can authenticate with googlemail-client when sending.
 */
export function useSetAccessToken() {
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (token: string) => {
      if (!actor) throw new Error("Actor not ready");
      return actor.setAccessToken(token);
    },
  });
}
