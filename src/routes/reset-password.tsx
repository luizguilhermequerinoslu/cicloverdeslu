import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Marca } from "@/components/slu/marca";
import { supabase } from "@/integrations/supabase/client";
import { notificarFalha, notificarSucesso } from "@/lib/notify";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — CicloVerde SLU" },
      { name: "description", content: "Defina uma nova senha de acesso ao CicloVerde SLU." },
      { property: "og:title", content: "Nova senha — CicloVerde SLU" },
      { property: "og:description", content: "Defina uma nova senha de acesso ao CicloVerde SLU." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [pronto, setPronto] = useState(false);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setPronto(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setPronto(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setCarregando(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) throw error;
      notificarSucesso("Senha atualizada com sucesso!");
      navigate({ to: "/", replace: true });
    } catch (err) {
      notificarFalha(err);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-background p-6">
      <Marca />
      <form onSubmit={salvar} className="surface w-full max-w-sm space-y-4 p-6">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <KeyRound className="size-5" />
        </span>
        <h1 className="text-lg font-bold">Defina uma nova senha</h1>
        {!pronto && <p className="text-sm text-muted-foreground">Abra esta página pelo link enviado ao seu e-mail.</p>}
        <div className="space-y-1.5">
          <Label htmlFor="senha">Nova senha</Label>
          <Input id="senha" type="password" minLength={8} required value={senha} onChange={(e) => setSenha(e.target.value)} className="h-12" />
        </div>
        <Button type="submit" size="xl" className="w-full" disabled={!pronto || carregando}>
          {carregando && <Loader2 className="animate-spin" />} Salvar senha
        </Button>
      </form>
    </div>
  );
}
