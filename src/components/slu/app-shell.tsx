import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeDollarSign,
  ClipboardList,
  Factory,
  FileBarChart2,
  Hourglass,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Marca } from "@/components/slu/marca";
import { supabase } from "@/integrations/supabase/client";
import { euQuery, type Eu } from "@/lib/queries";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Painel Geral", curto: "Painel", icon: LayoutDashboard },
  { to: "/manifestos", label: "Manifestos de Coleta", curto: "Manifestos", icon: ClipboardList },
  { to: "/unidades", label: "Unidades de Triagem", curto: "Triagem", icon: Factory },
  { to: "/relatorios", label: "Relatórios de Destinação", curto: "Relatórios", icon: FileBarChart2 },
  { to: "/auditoria", label: "Auditoria Blockchain", curto: "Auditoria", icon: ShieldCheck },
] as const;

const ADMIN_NAV = [
  { to: "/servidores", label: "Servidores", icon: Users },
  { to: "/incentivos", label: "Valores de Incentivo", icon: BadgeDollarSign },
] as const;

function useSair() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

function Iniciais({ nome }: { nome: string }) {
  const ini = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-bold text-sidebar-primary">
      {ini || "S"}
    </span>
  );
}

function Sidebar({ eu }: { eu: Eu }) {
  const sair = useSair();
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-68 flex-col bg-sidebar text-sidebar-foreground md:flex">
      <div className="px-5 pb-6 pt-6">
        <Marca claro />
      </div>
      <p className="px-5 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted">Operação</p>
      <nav className="flex flex-1 flex-col gap-1 px-3">
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.to === "/" }}
            className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
          >
            <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-sidebar-primary opacity-0 transition-opacity group-data-[status=active]:opacity-100" />
            <item.icon className="size-4.5 group-data-[status=active]:text-sidebar-primary" />
            {item.label}
          </Link>
        ))}
        {eu.admin && (
          <>
            <p className="px-2 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted">Administração</p>
            {ADMIN_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
              >
                <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-sidebar-primary opacity-0 transition-opacity group-data-[status=active]:opacity-100" />
                <item.icon className="size-4.5 group-data-[status=active]:text-sidebar-primary" />
                {item.label}
              </Link>
            ))}
          </>
        )}
      </nav>
      <div className="m-3 rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-3">
        <div className="flex items-center gap-3">
          <Iniciais nome={eu.nome} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-sidebar-accent-foreground">{eu.nome}</p>
            <p className="truncate text-xs text-sidebar-muted">
              {eu.matricula ? `Mat. ${eu.matricula}` : eu.email} {eu.admin && "· Admin"}
            </p>
          </div>
          <button onClick={sair} className="rounded-lg p-2 text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" aria-label="Sair">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

function MobileTopo({ eu }: { eu: Eu }) {
  const sair = useSair();
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-sidebar-border bg-sidebar px-4 py-3 md:hidden">
      <Marca claro />
      <div className="flex items-center gap-1">
        {eu.admin &&
          ADMIN_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-lg p-2 text-sidebar-muted data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-primary"
              aria-label={item.label}
            >
              <item.icon className="size-5" />
            </Link>
          ))}
        <button onClick={sair} className="rounded-lg p-2 text-sidebar-muted" aria-label="Sair">
          <LogOut className="size-5" />
        </button>
      </div>
    </header>
  );
}

function MobileNav() {
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar md:hidden">
      <div className="grid grid-cols-5">
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.to === "/" }}
            className="group flex h-17 flex-col items-center justify-center gap-1 text-[11px] font-medium text-sidebar-muted data-[status=active]:text-sidebar-primary"
          >
            <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-data-[status=active]:bg-sidebar-accent">
              <item.icon className="size-5" />
            </span>
            {item.curto}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function AguardandoAprovacao({ eu }: { eu: Eu }) {
  const sair = useSair();
  const queryClient = useQueryClient();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="surface w-full max-w-md p-8 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-ocean-soft text-ocean">
          <Hourglass className="size-6" />
        </span>
        <h1 className="mt-5 text-xl font-bold">Aguardando aprovação</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Olá, {eu.nome}. Seu cadastro foi recebido. Um administrador do SLU precisa liberar seu acesso antes que você veja os dados operacionais.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button size="xl" onClick={() => queryClient.invalidateQueries({ queryKey: ["eu"] })}>
            Verificar novamente
          </Button>
          <Button size="xl" variant="ghost" onClick={sair}>
            Sair
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const { data: eu, isLoading, error } = useQuery(euQuery());

  if (isLoading) {
    return (
      <div className="flex min-h-screen">
        <div className="hidden w-68 bg-sidebar md:block" />
        <div className="flex-1 space-y-4 p-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full rounded-3xl" />
        </div>
      </div>
    );
  }
  if (error || !eu) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center text-sm text-muted-foreground">
        Não foi possível carregar seu perfil. Atualize a página.
      </div>
    );
  }
  if (!eu.autorizado) return <AguardandoAprovacao eu={eu} />;

  return (
    <div className="min-h-screen bg-background">
      <Sidebar eu={eu} />
      <MobileTopo eu={eu} />
      <main className={cn("pb-thumb md:pl-68")}>
        <div className="mx-auto w-full max-w-7xl px-4 py-5 md:px-8 md:py-8">
          <Outlet />
        </div>
      </main>
      <MobileNav />
    </div>
  );
}
