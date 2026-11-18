import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ShieldOff, UserCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/slu/page-header";
import { supabase } from "@/integrations/supabase/client";
import { dataHora } from "@/lib/dominio";
import { notificarFalha, notificarSucesso } from "@/lib/notify";
import { euQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/servidores")({
  head: () => ({
    meta: [
      { title: "Servidores — CicloVerde SLU" },
      { name: "description", content: "Aprovação e controle de acesso dos servidores do SLU." },
      { property: "og:title", content: "Servidores — CicloVerde SLU" },
      { property: "og:description", content: "Aprovação e controle de acesso dos servidores do SLU." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Servidores,
});

function Servidores() {
  const qc = useQueryClient();
  const eu = useQuery(euQuery());
  const lista = useQuery({
    queryKey: ["servidores"],
    enabled: !!eu.data?.admin,
    queryFn: async () => {
      const [perfis, papeis] = await Promise.all([
        supabase.from("profiles").select("id, nome, matricula, equipe, email, created_at").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      if (perfis.error) throw perfis.error;
      if (papeis.error) throw papeis.error;
      return (perfis.data ?? []).map((p) => ({
        ...p,
        papeis: (papeis.data ?? []).filter((r) => r.user_id === p.id).map((r) => r.role),
      }));
    },
  });

  const alterar = useMutation({
    mutationFn: async ({ userId, aprovar }: { userId: string; aprovar: boolean }) => {
      const { error } = aprovar
        ? await supabase.from("user_roles").insert({ user_id: userId, role: "servidor" })
        : await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "servidor");
      if (error) throw error;
      return aprovar;
    },
    onSuccess: (aprovar) => {
      qc.invalidateQueries({ queryKey: ["servidores"] });
      notificarSucesso(aprovar ? "Acesso liberado!" : "Acesso revogado.");
    },
    onError: notificarFalha,
  });

  if (eu.data && !eu.data.admin) {
    return <p className="surface p-8 text-center text-sm text-muted-foreground">Apenas administradores podem gerenciar servidores.</p>;
  }

  const pendentes = (lista.data ?? []).filter((p) => p.papeis.length === 0);
  const ativos = (lista.data ?? []).filter((p) => p.papeis.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Administração" titulo="Servidores" descricao="Libere o acesso de novos servidores após conferir matrícula e equipe." />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-semibold">
          Aguardando aprovação <Badge variant="em_coleta">{pendentes.length}</Badge>
        </h2>
        {lista.isLoading ? (
          <Skeleton className="h-20 rounded-2xl" />
        ) : pendentes.length === 0 ? (
          <p className="surface p-5 text-sm text-muted-foreground">Nenhum cadastro pendente.</p>
        ) : (
          pendentes.map((p) => (
            <Card key={p.id} className="flex flex-col gap-3 rounded-2xl border-border/70 p-4 shadow-card sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{p.nome || p.email}</p>
                <p className="text-sm text-muted-foreground">
                  Mat. {p.matricula || "—"} · Equipe {p.equipe || "—"} · {p.email}
                </p>
                <p className="text-xs text-muted-foreground">Cadastro em {dataHora(p.created_at)}</p>
              </div>
              <Button size="xl" variant="cta" onClick={() => alterar.mutate({ userId: p.id, aprovar: true })} disabled={alterar.isPending}>
                <UserCheck /> Aprovar
              </Button>
            </Card>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Servidores ativos</h2>
        <Card className="divide-y rounded-2xl border-border/70 shadow-card">
          {ativos.map((p) => (
            <div key={p.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{p.nome || p.email}</p>
                <p className="text-sm text-muted-foreground">
                  Mat. {p.matricula || "—"} · {p.email}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {p.papeis.includes("admin") && <Badge variant="ocean">Admin</Badge>}
                <Badge variant="destinado">
                  <Check className="size-3" /> Servidor
                </Badge>
                {!p.papeis.includes("admin") && p.id !== eu.data?.id && (
                  <Button variant="ghost" size="sm" onClick={() => alterar.mutate({ userId: p.id, aprovar: false })}>
                    <ShieldOff /> Revogar
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}
