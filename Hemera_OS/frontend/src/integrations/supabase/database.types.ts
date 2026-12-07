export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          education_level: Database["public"]["Enums"]["education_level"] | null
          full_name: string
          id: string
          school_name: string | null
          school_tenant_id: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          education_level?:
            | Database["public"]["Enums"]["education_level"]
            | null
          full_name?: string
          id: string
          school_name?: string | null
          school_tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          education_level?:
            | Database["public"]["Enums"]["education_level"]
            | null
          full_name?: string
          id?: string
          school_name?: string | null
          school_tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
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
      turmas: {
        Row: {
          id: string
          school_tenant_id: string
          nome: string
          periodo: string
          ano_letivo: number
          created_at: string
        }
        Insert: {
          id: string
          school_tenant_id: string
          nome: string
          periodo?: string
          ano_letivo?: number
          created_at?: string
        }
        Update: {
          id?: string
          school_tenant_id?: string
          nome?: string
          periodo?: string
          ano_letivo?: number
          created_at?: string
        }
        Relationships: []
      }
      mural_avisos: {
        Row: {
          id: string
          school_tenant_id: string
          turma_id: string
          titulo: string
          conteudo: string
          autor_nome: string
          autor_role: string
          fixado: boolean
          criado_em: string
        }
        Insert: {
          id?: string
          school_tenant_id: string
          turma_id: string
          titulo: string
          conteudo: string
          autor_nome: string
          autor_role?: string
          fixado?: boolean
          criado_em?: string
        }
        Update: {
          id?: string
          school_tenant_id?: string
          turma_id?: string
          titulo?: string
          conteudo?: string
          autor_nome?: string
          autor_role?: string
          fixado?: boolean
          criado_em?: string
        }
        Relationships: []
      }
      aulas: {
        Row: {
          id: string
          school_tenant_id: string
          turma_id: string
          modulo: string
          titulo: string
          tipo: string
          conteudo: string
          ordem: number
        }
        Insert: {
          id: string
          school_tenant_id: string
          turma_id: string
          modulo: string
          titulo: string
          tipo: string
          conteudo: string
          ordem?: number
        }
        Update: {
          id?: string
          school_tenant_id?: string
          turma_id?: string
          modulo?: string
          titulo?: string
          tipo?: string
          conteudo?: string
          ordem?: number
        }
        Relationships: []
      }
      notas: {
        Row: {
          id: string
          school_tenant_id: string
          turma_id: string
          aluno_email: string
          disciplina: string
          atividade: string
          valor: number
          feedback: string
          criado_em: string
        }
        Insert: {
          id?: string
          school_tenant_id: string
          turma_id: string
          aluno_email: string
          disciplina: string
          atividade: string
          valor: number
          feedback?: string
          criado_em?: string
        }
        Update: {
          id?: string
          school_tenant_id?: string
          turma_id?: string
          aluno_email?: string
          disciplina?: string
          atividade?: string
          valor?: number
          feedback?: string
          criado_em?: string
        }
        Relationships: []
      }
      entregas_exercicios: {
        Row: {
          id: string
          school_tenant_id: string
          turma_id: string
          aula_id: string
          aluno_email: string
          resposta: string
          status: string
          enviado_em: string
        }
        Insert: {
          id?: string
          school_tenant_id: string
          turma_id: string
          aula_id: string
          aluno_email: string
          resposta: string
          status?: string
          enviado_em?: string
        }
        Update: {
          id?: string
          school_tenant_id?: string
          turma_id?: string
          aula_id?: string
          aluno_email?: string
          resposta?: string
          status?: string
          enviado_em?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "professor" | "aluno" | "admin"
      education_level:
        | "creche"
        | "fundamental_1"
        | "fundamental_2"
        | "medio"
        | "superior"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["professor", "aluno", "admin"],
      education_level: [
        "creche",
        "fundamental_1",
        "fundamental_2",
        "medio",
        "superior",
      ],
    },
  },
} as const
