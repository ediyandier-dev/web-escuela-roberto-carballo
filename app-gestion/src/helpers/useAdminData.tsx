import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAdminState } from "../endpoints/admin/state_GET.schema";
import {
  postAdminAction,
  type InputType,
} from "../endpoints/admin/action_POST.schema";
import { toast } from "./toast";

export const ADMIN_STATE_KEY = ["admin", "state"] as const;

export function useAdminState() {
  return useQuery({
    queryKey: ADMIN_STATE_KEY,
    queryFn: () => getAdminState(),
    staleTime: 15_000,
  });
}

/** run(accion, mensajeOk, despues) → ejecuta una acción de administrador y refresca los datos. */
export function useRun() {
  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: (body: InputType) => postAdminAction(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ADMIN_STATE_KEY }),
    onError: (e: Error) => toast.error(e.message),
  });
  const run = (body: InputType, okMessage?: string, after?: () => void) =>
    mutate(body, {
      onSuccess: () => {
        if (okMessage) toast.success(okMessage);
        after?.();
      },
    });
  return { run, pending: isPending };
}
