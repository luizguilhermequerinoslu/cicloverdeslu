import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** Mantém mapa, listas e métricas atualizados em tempo real. */
export function useColetasRealtime() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`coletas-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "coletas" }, () => {
        queryClient.invalidateQueries({ queryKey: ["coletas"] });
        queryClient.invalidateQueries({ queryKey: ["metricas"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
