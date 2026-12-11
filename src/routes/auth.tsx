import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, Loader2, MailCheck, ShieldCheck } from "lucide-react";

import heroAsset from "@/assets/garis-slu-esplanada.png.asset.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Marca } from "@/components/slu/marca";
import { supabase } from "@/integrations/supabase/client";
import { notificarFalha, notificarSucesso } from "@/lib/notify";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — CicloVerde SLU" },
      { name: "description", content: "Acesso restrito aos servidores do Serviço de Limpeza Urbana." },
      { property: "og:title", content: "Entrar — CicloVerde SLU" },
      { property: "og:description", content: "Acesso restrito aos servidores do Serviço de Limpeza Urbana." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Modo = "entrar" | "cadastrar" | "recuperar";

function AuthPage() {
  const navigate = useNavigate();
  const [modo, setModo] = useState<Modo>("entrar");
  const [carregando, setCarregando] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const [form, setForm] = useState({ nome: "", matricula: "", equipe: "", email: "", senha: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/", replace: true });
    });
  }, [navigate]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setCarregando(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.senha });
        if (error) throw error;
        notificarSucesso("Acesso autorizado", "Bem-vindo ao CicloVerde SLU.");
        navigate({ to: "/", replace: true });
      } else if (modo === "cadastrar") {
        const { data, error } = await supabase.auth.signUp({
          email: form.email,
          password: form.senha,
          options: {
            emailRedirectTo: window.location.origin,
            data: { nome: form.nome, matricula: form.matricula, equipe: form.equipe },
          },
        });
        if (error) throw error;
        if (data.session) navigate({ to: "/", replace: true });
        else setEnviado("Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, um administrador liberará seu acesso.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(form.email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setEnviado("Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.");
      }
    } catch (err) {
      notificarFalha(err);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-background">
      <div className="relative hidden w-[46%] overflow-hidden lg:block">
        <img src={heroAsset.url} alt="Agentes de limpeza do SLU varrendo o Eixo Monumental, com o Congresso Nacional ao fundo" width={1600} height={1066} className="absolute inset-0 size-full object-cover object-[60%_center]" />
        <div className="absolute inset-0 bg-gradient-to-t from-sidebar via-sidebar/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-sidebar-accent-foreground">
          <p className="eyebrow text-sidebar-primary">Serviço de Limpeza Urbana</p>
          <h2 className="mt-3 max-w-md text-3xl font-bold leading-tight">Cada quilo rastreado, da calçada à destinação final.</h2>
          <div className="mt-6 flex flex-wrap gap-4 text-sm text-sidebar-foreground">
            <span className="inline-flex items-center gap-2"><BadgeCheck className="size-4 text-sidebar-primary" /> Manifestos digitais</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-sidebar-primary" /> Registro imutável</span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col px-5 py-8 sm:px-10">
        <Marca />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          {enviado ? (
            <div className="surface p-6 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-ocean-soft text-ocean">
                <MailCheck className="size-6" />
              </span>
              <h1 className="mt-4 text-lg font-bold">Verifique seu e-mail</h1>
              <p className="mt-2 text-sm text-muted-foreground">{enviado}</p>
              <Button variant="ghost" className="mt-4" onClick={() => { setEnviado(null); setModo("entrar"); }}>
                Voltar para o login
              </Button>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight">
                {modo === "entrar" ? "Acesso do servidor" : modo === "cadastrar" ? "Solicitar acesso" : "Recuperar senha"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {modo === "cadastrar"
                  ? "Seu acesso será liberado após aprovação de um administrador."
                  : modo === "entrar"
                    ? "Entre com seu e-mail institucional."
                    : "Informe seu e-mail para receber o link."}
              </p>

              {modo !== "recuperar" && (
                <div className="mt-6 grid grid-cols-2 rounded-xl bg-secondary p-1">
                  {(["entrar", "cadastrar"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModo(m)}
                      className={cn(
                        "rounded-lg py-2 text-sm font-semibold transition-all",
                        modo === m ? "bg-card text-foreground shadow-card" : "text-muted-foreground",
                      )}
                    >
                      {m === "entrar" ? "Entrar" : "Cadastrar"}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={enviar} className="mt-6 space-y-4">
                {modo === "cadastrar" && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="nome">Nome completo</Label>
                      <Input id="nome" required value={form.nome} onChange={set("nome")} className="h-12" />
                    </div>
                    <div className="flex gap-3">
                      <div className="flex-1 space-y-1.5">
                        <Label htmlFor="matricula">Matrícula</Label>
                        <Input id="matricula" required value={form.matricula} onChange={set("matricula")} className="h-12" />
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <Label htmlFor="equipe">Equipe</Label>
                        <Input id="equipe" required placeholder="EQ-01" value={form.equipe} onChange={set("equipe")} className="h-12" />
                      </div>
                    </div>
                  </>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail</Label>
                  <Input id="email" type="email" required autoComplete="email" value={form.email} onChange={set("email")} className="h-12" />
                </div>
                {modo !== "recuperar" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="senha">Senha</Label>
                      {modo === "entrar" && (
                        <button type="button" onClick={() => setModo("recuperar")} className="text-xs font-medium text-primary hover:underline">
                          Esqueci a senha
                        </button>
                      )}
                    </div>
                    <Input
                      id="senha"
                      type="password"
                      required
                      minLength={8}
                      autoComplete={modo === "entrar" ? "current-password" : "new-password"}
                      value={form.senha}
                      onChange={set("senha")}
                      className="h-12"
                    />
                  </div>
                )}
                <Button type="submit" size="xl" variant="cta" className="w-full" disabled={carregando}>
                  {carregando && <Loader2 className="animate-spin" />}
                  {modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Solicitar acesso" : "Enviar link"}
                </Button>
                {modo === "recuperar" && (
                  <Button type="button" variant="ghost" className="w-full" onClick={() => setModo("entrar")}>
                    Voltar
                  </Button>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
