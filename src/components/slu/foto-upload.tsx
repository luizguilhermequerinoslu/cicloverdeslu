import { useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, X } from "lucide-react";

import { enviarFoto } from "@/lib/arquivos";
import { notificarFalha } from "@/lib/notify";
import { cn } from "@/lib/utils";

interface FotoUploadProps {
  rotulo: string;
  pasta: string;
  valor: string | null;
  onChange: (caminho: string | null) => void;
  aceita?: string;
}

/** Captura/envio de foto direto para o armazenamento privado. */
export function FotoUpload({ rotulo, pasta, valor, onChange, aceita = "image/*" }: FotoUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [nome, setNome] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function selecionar(arquivo: File | undefined) {
    if (!arquivo) return;
    setEnviando(true);
    try {
      const caminho = await enviarFoto(arquivo, pasta);
      setPreview(arquivo.type.startsWith("image/") ? URL.createObjectURL(arquivo) : null);
      setNome(arquivo.name);
      onChange(caminho);
    } catch (e) {
      notificarFalha(e);
    } finally {
      setEnviando(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div
      className={cn(
        "relative flex items-center gap-3 rounded-xl border border-dashed p-3 transition-colors",
        valor ? "border-primary/40 bg-primary-soft/60" : "border-input bg-muted/40 hover:bg-muted",
      )}
    >
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={enviando}
        className="flex flex-1 items-center gap-3 text-left"
        aria-label={rotulo}
      >
        <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-card text-muted-foreground shadow-card">
          {enviando ? (
            <Loader2 className="size-5 animate-spin" />
          ) : preview ? (
            <img src={preview} alt="" className="size-full object-cover" />
          ) : valor ? (
            <CheckCircle2 className="size-5 text-primary" />
          ) : (
            <Camera className="size-5" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{rotulo}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {enviando ? "Enviando…" : valor ? (nome ?? "Arquivo anexado") : "Toque para fotografar ou anexar"}
          </span>
        </span>
      </button>
      {valor && !enviando && (
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setPreview(null);
            setNome(null);
          }}
          className="rounded-full p-1.5 text-muted-foreground hover:bg-card"
          aria-label="Remover foto"
        >
          <X className="size-4" />
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={aceita}
        capture={aceita.startsWith("image") ? "environment" : undefined}
        className="hidden"
        onChange={(e) => selecionar(e.target.files?.[0])}
      />
    </div>
  );
}
