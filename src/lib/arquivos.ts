import { supabase } from "@/integrations/supabase/client";

export const BUCKET = "registros";

export async function enviarFoto(arquivo: File, pasta: string) {
  const { data: u } = await supabase.auth.getUser();
  const ext = (arquivo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const caminho = `${u.user?.id ?? "anon"}/${pasta}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, arquivo, {
    contentType: arquivo.type || undefined,
    upsert: false,
  });
  if (error) throw error;
  return caminho;
}

/** Gera URLs assinadas em lote (uma chamada para N arquivos). */
export async function urlsAssinadas(caminhos: string[]) {
  const unicos = Array.from(new Set(caminhos.filter(Boolean)));
  if (!unicos.length) return {} as Record<string, string>;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(unicos, 60 * 60);
  if (error) throw error;
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl]));
}
