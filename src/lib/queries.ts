import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Composicao, Material, StatusColeta, TabelaIncentivos } from "./dominio";

/** Uma única consulta com relacionamentos embutidos — evita N+1. */
export const COLETA_SELECT =
  "id, codigo, status, \"timestamp\", localizacao, latitude, longitude, tipo_residuo, placa_veiculo, fotos, observacoes, created_at, equipes(id, codigo, nome, regiao), pesagens(id, peso_bruto, tara, peso_liquido, foto_path, created_at), triagem(id, unidade, papel, plastico, vidro, metal, organicos, rejeito, foto_path, created_at), destinacao(id, entidade_recebedora, tipo_destinacao, comprovante_url, created_at)";

export interface FotoRegistro {
  etapa: string;
  path: string;
}

export interface Coleta {
  id: string;
  codigo: string;
  status: StatusColeta;
  timestamp: string;
  localizacao: string;
  latitude: number;
  longitude: number;
  tipo_residuo: string;
  placa_veiculo: string | null;
  fotos: FotoRegistro[];
  observacoes: string | null;
  created_at: string;
  equipes: { id: string; codigo: string; nome: string; regiao: string } | null;
  pesagens: { id: string; peso_bruto: number; tara: number; peso_liquido: number | null; foto_path: string | null; created_at: string } | null;
  triagem: (Composicao & { id: string; unidade: string; foto_path: string | null; created_at: string }) | null;
  destinacao: { id: string; entidade_recebedora: string; tipo_destinacao: string; comprovante_url: string | null; created_at: string } | null;
}

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

function normalizar(row: Record<string, unknown>): Coleta {
  return {
    ...(row as unknown as Coleta),
    fotos: Array.isArray(row["fotos"]) ? (row["fotos"] as FotoRegistro[]) : [],
    equipes: one(row["equipes"] as Coleta["equipes"]),
    pesagens: one(row["pesagens"] as Coleta["pesagens"]),
    triagem: one(row["triagem"] as Coleta["triagem"]),
    destinacao: one(row["destinacao"] as Coleta["destinacao"]),
  };
}

export const coletasQuery = () =>
  queryOptions({
    queryKey: ["coletas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coletas")
        .select(COLETA_SELECT)
        .order("timestamp", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []).map((r) => normalizar(r as Record<string, unknown>));
    },
  });

export const coletaQuery = (id: string) =>
  queryOptions({
    queryKey: ["coletas", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("coletas").select(COLETA_SELECT).eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? normalizar(data as Record<string, unknown>) : null;
    },
  });

export interface Metricas {
  status: Partial<Record<StatusColeta, number>>;
  total_coletado: number;
  materiais: Composicao;
  serie: { dia: string; coletado: number; recuperado: number; triado: number }[];
  por_unidade: { unidade: string; triagens: number; recuperado: number; rejeito: number }[];
}

export const metricasQuery = () =>
  queryOptions({
    queryKey: ["metricas"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("metricas_painel");
      if (error) throw error;
      return data as unknown as Metricas;
    },
  });

export const equipesQuery = () =>
  queryOptions({
    queryKey: ["equipes"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("equipes").select("id, codigo, nome, regiao").order("codigo");
      if (error) throw error;
      return data ?? [];
    },
  });

export interface Bloco {
  bloco: number;
  coleta_id: string | null;
  tabela: string;
  evento: string;
  registro_id: string;
  payload: Record<string, unknown>;
  autor: string | null;
  hash_anterior: string;
  hash: string;
  created_at: string;
  coletas: { codigo: string } | null;
}

const BLOCO_SELECT = "bloco, coleta_id, tabela, evento, registro_id, payload, autor, hash_anterior, hash, created_at, coletas(codigo)";

export const blocosQuery = (limite: number) =>
  queryOptions({
    queryKey: ["auditoria", "cadeia", limite],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("auditoria_blockchain")
        .select(BLOCO_SELECT)
        .order("bloco", { ascending: false })
        .limit(limite);
      if (error) throw error;
      return (data ?? []).map((b) => ({ ...(b as unknown as Bloco), coletas: one((b as Record<string, unknown>)["coletas"] as Bloco["coletas"]) }));
    },
  });

export const blocosDaColetaQuery = (coletaId: string) =>
  queryOptions({
    queryKey: ["auditoria", "coleta", coletaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("auditoria_blockchain")
        .select(BLOCO_SELECT)
        .eq("coleta_id", coletaId)
        .order("bloco", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((b) => ({ ...(b as unknown as Bloco), coletas: one((b as Record<string, unknown>)["coletas"] as Bloco["coletas"]) }));
    },
  });

export interface Eu {
  id: string;
  email: string | null;
  nome: string;
  matricula: string;
  equipe: string;
  papeis: ("admin" | "servidor")[];
  autorizado: boolean;
  admin: boolean;
}

export const euQuery = () =>
  queryOptions({
    queryKey: ["eu"],
    queryFn: async (): Promise<Eu | null> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const [perfil, papeis] = await Promise.all([
        supabase.from("profiles").select("nome, matricula, equipe, email").eq("id", u.user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", u.user.id),
      ]);
      if (perfil.error) throw perfil.error;
      if (papeis.error) throw papeis.error;
      const roles = (papeis.data ?? []).map((r) => r.role);
      return {
        id: u.user.id,
        email: u.user.email ?? null,
        nome: perfil.data?.nome || u.user.email?.split("@")[0] || "Servidor",
        matricula: perfil.data?.matricula ?? "",
        equipe: perfil.data?.equipe ?? "",
        papeis: roles,
        autorizado: roles.length > 0,
        admin: roles.includes("admin"),
      };
    },
  });

export interface IncentivoMaterial {
  material: Material;
  valor_por_tonelada: number;
  atualizado_por: string | null;
  updated_at: string;
}

export const incentivosQuery = () =>
  queryOptions({
    queryKey: ["incentivos", "valores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incentivos_material")
        .select("material, valor_por_tonelada, atualizado_por, updated_at");
      if (error) throw error;
      const linhas = (data ?? []).map((l) => ({ ...l, valor_por_tonelada: Number(l.valor_por_tonelada) })) as IncentivoMaterial[];
      const tabela: TabelaIncentivos = Object.fromEntries(linhas.map((l) => [l.material, l.valor_por_tonelada]));
      return { linhas, tabela };
    },
  });

export interface AlteracaoIncentivo {
  id: string;
  material: Material;
  valor_anterior: number;
  valor_novo: number;
  motivo: string;
  alterado_por_nome: string;
  created_at: string;
}

export const historicoIncentivosQuery = () =>
  queryOptions({
    queryKey: ["incentivos", "historico"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incentivos_historico")
        .select("id, material, valor_anterior, valor_novo, motivo, alterado_por_nome, created_at")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return (data ?? []).map((h) => ({ ...h, valor_anterior: Number(h.valor_anterior), valor_novo: Number(h.valor_novo) })) as AlteracaoIncentivo[];
    },
  });
