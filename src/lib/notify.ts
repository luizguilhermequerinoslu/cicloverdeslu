import { toast } from "sonner";

export function notificarSucesso(mensagem: string, descricao?: string) {
  toast.success(`✅ ${mensagem}`, { description: descricao });
}

export function notificarFalha(erro: unknown) {
  const detalhe =
    erro instanceof Error ? erro.message : typeof erro === "object" && erro && "message" in erro ? String((erro as { message: unknown }).message) : undefined;
  const ehRede = !detalhe || /fetch|network|failed to|timeout/i.test(detalhe);
  toast.error("❌ Falha na conexão. Tente novamente.", { description: ehRede ? undefined : detalhe });
}
