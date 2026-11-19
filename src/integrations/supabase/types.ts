export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      auditoria_blockchain: {
        Row: {
          autor: string | null
          bloco: number
          coleta_id: string | null
          created_at: string
          evento: string
          hash: string
          hash_anterior: string
          payload: Json
          registro_id: string
          tabela: string
        }
        Insert: {
          autor?: string | null
          bloco?: number
          coleta_id?: string | null
          created_at?: string
          evento: string
          hash: string
          hash_anterior: string
          payload: Json
          registro_id: string
          tabela: string
        }
        Update: {
          autor?: string | null
          bloco?: number
          coleta_id?: string | null
          created_at?: string
          evento?: string
          hash?: string
          hash_anterior?: string
          payload?: Json
          registro_id?: string
          tabela?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_blockchain_coleta_id_fkey"
            columns: ["coleta_id"]
            isOneToOne: false
            referencedRelation: "coletas"
            referencedColumns: ["id"]
          },
        ]
      }
      coletas: {
        Row: {
          codigo: string
          created_at: string
          criado_por: string | null
          equipe_id: string
          fotos: Json
          id: string
          latitude: number
          localizacao: string
          longitude: number
          observacoes: string | null
          placa_veiculo: string | null
          status: Database["public"]["Enums"]["status_coleta"]
          timestamp: string
          tipo_residuo: string
          updated_at: string
        }
        Insert: {
          codigo?: string
          created_at?: string
          criado_por?: string | null
          equipe_id: string
          fotos?: Json
          id?: string
          latitude: number
          localizacao?: string
          longitude: number
          observacoes?: string | null
          placa_veiculo?: string | null
          status?: Database["public"]["Enums"]["status_coleta"]
          timestamp?: string
          tipo_residuo: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          criado_por?: string | null
          equipe_id?: string
          fotos?: Json
          id?: string
          latitude?: number
          localizacao?: string
          longitude?: number
          observacoes?: string | null
          placa_veiculo?: string | null
          status?: Database["public"]["Enums"]["status_coleta"]
          timestamp?: string
          tipo_residuo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coletas_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
        ]
      }
      destinacao: {
        Row: {
          coleta_id: string
          comprovante_url: string | null
          created_at: string
          entidade_recebedora: string
          id: string
          registrado_por: string | null
          tipo_destinacao: string
        }
        Insert: {
          coleta_id: string
          comprovante_url?: string | null
          created_at?: string
          entidade_recebedora: string
          id?: string
          registrado_por?: string | null
          tipo_destinacao?: string
        }
        Update: {
          coleta_id?: string
          comprovante_url?: string | null
          created_at?: string
          entidade_recebedora?: string
          id?: string
          registrado_por?: string | null
          tipo_destinacao?: string
        }
        Relationships: [
          {
            foreignKeyName: "destinacao_coleta_id_fkey"
            columns: ["coleta_id"]
            isOneToOne: true
            referencedRelation: "coletas"
            referencedColumns: ["id"]
          },
        ]
      }
      equipes: {
        Row: {
          codigo: string
          created_at: string
          id: string
          nome: string
          regiao: string
        }
        Insert: {
          codigo: string
          created_at?: string
          id?: string
          nome: string
          regiao: string
        }
        Update: {
          codigo?: string
          created_at?: string
          id?: string
          nome?: string
          regiao?: string
        }
        Relationships: []
      }
      incentivos_historico: {
        Row: {
          alterado_por: string | null
          alterado_por_nome: string
          created_at: string
          id: string
          material: string
          motivo: string
          valor_anterior: number
          valor_novo: number
        }
        Insert: {
          alterado_por?: string | null
          alterado_por_nome?: string
          created_at?: string
          id?: string
          material: string
          motivo?: string
          valor_anterior: number
          valor_novo: number
        }
        Update: {
          alterado_por?: string | null
          alterado_por_nome?: string
          created_at?: string
          id?: string
          material?: string
          motivo?: string
          valor_anterior?: number
          valor_novo?: number
        }
        Relationships: []
      }
      incentivos_material: {
        Row: {
          atualizado_por: string | null
          material: string
          updated_at: string
          valor_por_tonelada: number
        }
        Insert: {
          atualizado_por?: string | null
          material: string
          updated_at?: string
          valor_por_tonelada: number
        }
        Update: {
          atualizado_por?: string | null
          material?: string
          updated_at?: string
          valor_por_tonelada?: number
        }
        Relationships: []
      }
      pesagens: {
        Row: {
          coleta_id: string
          created_at: string
          foto_path: string | null
          id: string
          peso_bruto: number
          peso_liquido: number | null
          registrado_por: string | null
          tara: number
        }
        Insert: {
          coleta_id: string
          created_at?: string
          foto_path?: string | null
          id?: string
          peso_bruto: number
          peso_liquido?: number | null
          registrado_por?: string | null
          tara: number
        }
        Update: {
          coleta_id?: string
          created_at?: string
          foto_path?: string | null
          id?: string
          peso_bruto?: number
          peso_liquido?: number | null
          registrado_por?: string | null
          tara?: number
        }
        Relationships: [
          {
            foreignKeyName: "pesagens_coleta_id_fkey"
            columns: ["coleta_id"]
            isOneToOne: true
            referencedRelation: "coletas"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          equipe: string
          id: string
          matricula: string
          nome: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          equipe?: string
          id: string
          matricula?: string
          nome?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          equipe?: string
          id?: string
          matricula?: string
          nome?: string
        }
        Relationships: []
      }
      triagem: {
        Row: {
          coleta_id: string
          created_at: string
          foto_path: string | null
          id: string
          metal: number
          organicos: number
          papel: number
          plastico: number
          registrado_por: string | null
          rejeito: number
          unidade: string
          vidro: number
        }
        Insert: {
          coleta_id: string
          created_at?: string
          foto_path?: string | null
          id?: string
          metal?: number
          organicos?: number
          papel?: number
          plastico?: number
          registrado_por?: string | null
          rejeito?: number
          unidade: string
          vidro?: number
        }
        Update: {
          coleta_id?: string
          created_at?: string
          foto_path?: string | null
          id?: string
          metal?: number
          organicos?: number
          papel?: number
          plastico?: number
          registrado_por?: string | null
          rejeito?: number
          unidade?: string
          vidro?: number
        }
        Relationships: [
          {
            foreignKeyName: "triagem_coleta_id_fkey"
            columns: ["coleta_id"]
            isOneToOne: true
            referencedRelation: "coletas"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      atualizar_incentivos: {
        Args: { p_motivo: string; p_valores: Json }
        Returns: number
      }
      calcular_hash: {
        Args: {
          _anterior: string
          _bloco: number
          _evento: string
          _payload: Json
          _ts: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_servidor: { Args: { _user_id: string }; Returns: boolean }
      metricas_painel: { Args: never; Returns: Json }
      registrar_coleta: {
        Args: {
          p_equipe_id: string
          p_foto_pesagem: string
          p_fotos: Json
          p_latitude: number
          p_localizacao: string
          p_longitude: number
          p_observacoes: string
          p_peso_bruto: number
          p_placa: string
          p_tara: number
          p_tipo_residuo: string
        }
        Returns: Json
      }
      verificar_cadeia: {
        Args: never
        Returns: {
          integros: number
          primeiro_bloco_invalido: number
          total: number
          ultimo_hash: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "servidor"
      status_coleta: "em_coleta" | "em_transito" | "triado" | "destinado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "servidor"],
      status_coleta: ["em_coleta", "em_transito", "triado", "destinado"],
    },
  },
} as const
