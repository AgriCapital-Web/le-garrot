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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      adhesions: {
        Row: {
          commune: string
          created_at: string
          email: string | null
          ayant_droit_filiation: string
          effectif_total: number | null
          montant_adhesion: number | null
          montant_carences: number | null
          formule: string
          id: string
          nom: string
          numero: string
          prenoms: string
          statut: string
          telephone: string
          user_id: string | null
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          commune?: string
          created_at?: string
          email?: string | null
          ayant_droit_filiation?: string
          effectif_total?: number | null
          montant_adhesion?: number | null
          montant_carences?: number | null
          formule: string
          id?: string
          nom: string
          numero?: string
          prenoms: string
          statut?: string
          telephone: string
          user_id?: string | null
          whatsapp?: string
        }
        Update: {
          commune?: string
          created_at?: string
          email?: string | null
          ayant_droit_filiation?: string
          effectif_total?: number | null
          montant_adhesion?: number | null
          montant_carences?: number | null
          formule?: string
          id?: string
          nom?: string
          numero?: string
          prenoms?: string
          statut?: string
          telephone?: string
          user_id?: string | null
          whatsapp?: string
        }
        Relationships: []
      }
      dossiers: {
        Row: {
          adhesion_id: string
          commentaire: string
          created_at: string
          date_deces: string
          declarant: string
          etape: string
          historique: NonNullable<Json>
          id: string
          membre_id: string
          pieces: string[]
          telephone_declarant: string
        }
        ComputedFields: never
        Insert: {
          adhesion_id: string
          commentaire?: string
          created_at?: string
          date_deces: string
          declarant?: string
          etape?: string
          historique?: NonNullable<Json>
          id?: string
          membre_id: string
          pieces?: string[]
          telephone_declarant?: string
        }
        Update: {
          adhesion_id?: string
          commentaire?: string
          created_at?: string
          date_deces?: string
          declarant?: string
          etape?: string
          historique?: NonNullable<Json>
          id?: string
          membre_id?: string
          pieces?: string[]
          telephone_declarant?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossiers_adhesion_id_fkey"
            columns: ["adhesion_id"]
            isOneToOne: false
            referencedRelation: "adhesions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dossiers_membre_id_fkey"
            columns: ["membre_id"]
            isOneToOne: false
            referencedRelation: "membres"
            referencedColumns: ["id"]
          },
        ]
      }
      membres: {
        Row: {
          adhesion_id: string
          carence_debut: string
          carences_payees: number
          cle_identite: string
          created_at: string
          date_naissance: string | null
          type_piece: string
          numero_piece: string
          id: string
          inscrit_le: string
          lien: string
          nom: string
          prenoms: string
          remplace_id: string | null
          statut: string
        }
        ComputedFields: never
        Insert: {
          adhesion_id: string
          carence_debut?: string
          carences_payees?: number
          cle_identite: string
          created_at?: string
          date_naissance?: string | null
          type_piece?: string
          numero_piece?: string
          id?: string
          inscrit_le?: string
          lien?: string
          nom: string
          prenoms: string
          remplace_id?: string | null
          statut?: string
        }
        Update: {
          adhesion_id?: string
          carence_debut?: string
          carences_payees?: number
          cle_identite?: string
          created_at?: string
          date_naissance?: string | null
          type_piece?: string
          numero_piece?: string
          id?: string
          inscrit_le?: string
          lien?: string
          nom?: string
          prenoms?: string
          remplace_id?: string | null
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "membres_adhesion_id_fkey"
            columns: ["adhesion_id"]
            isOneToOne: false
            referencedRelation: "adhesions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membres_remplace_id_fkey"
            columns: ["remplace_id"]
            isOneToOne: false
            referencedRelation: "membres"
            referencedColumns: ["id"]
          },
        ]
      }
      paiements: {
        Row: {
          adhesion_id: string
          created_at: string
          id: string
          lie_a: string | null
          montant: number
          transaction_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          adhesion_id: string
          created_at?: string
          id?: string
          lie_a?: string | null
          montant: number
          transaction_id: string
          type: string
        }
        Update: {
          adhesion_id?: string
          created_at?: string
          id?: string
          lie_a?: string | null
          montant?: number
          transaction_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "paiements_adhesion_id_fkey"
            columns: ["adhesion_id"]
            isOneToOne: false
            referencedRelation: "adhesions"
            referencedColumns: ["id"]
          },
        ]
      }
      prets: {
        Row: {
          adhesion_id: string
          created_at: string
          id: string
          mois: number
          montant: number
          motif: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          adhesion_id: string
          created_at?: string
          id?: string
          mois: number
          montant: number
          motif?: string
          statut?: string
        }
        Update: {
          adhesion_id?: string
          created_at?: string
          id?: string
          mois?: number
          montant?: number
          motif?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "prets_adhesion_id_fkey"
            columns: ["adhesion_id"]
            isOneToOne: false
            referencedRelation: "adhesions"
            referencedColumns: ["id"]
          },
        ]
      }
      reconstitutions: {
        Row: {
          created_at: string
          dossier_id: string
          id: string
          montant_par_adherent: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dossier_id: string
          id?: string
          montant_par_adherent: number
        }
        Update: {
          created_at?: string
          dossier_id?: string
          id?: string
          montant_par_adherent?: number
        }
        Relationships: [
          {
            foreignKeyName: "reconstitutions_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      relances: {
        Row: {
          adhesion_id: string
          canal: string
          cle_automatique: string | null
          created_at: string
          erreur: string | null
          id: string
          motif: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          adhesion_id: string
          canal: string
          cle_automatique?: string | null
          created_at?: string
          erreur?: string | null
          id?: string
          motif: string
          statut?: string
        }
        Update: {
          adhesion_id?: string
          canal?: string
          cle_automatique?: string | null
          created_at?: string
          erreur?: string | null
          id?: string
          motif?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "relances_adhesion_id_fkey"
            columns: ["adhesion_id"]
            isOneToOne: false
            referencedRelation: "adhesions"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          id: string
          user_id: string | null
          adhesion_id: string | null
          type: string
          titre: string
          message: string
          lu: boolean
          metadata: Json
          created_at: string
          delivery_status: string
          delivery_channel: string
          delivery_message_id: string | null
          sent_at: string | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          adhesion_id?: string | null
          type: string
          titre: string
          message: string
          lu?: boolean
          metadata?: Json
          created_at?: string
          delivery_status?: string
          delivery_channel?: string
          delivery_message_id?: string | null
          sent_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          adhesion_id?: string | null
          type?: string
          titre?: string
          message?: string
          lu?: boolean
          metadata?: Json
          created_at?: string
          delivery_status?: string
          delivery_channel?: string
          delivery_message_id?: string | null
          sent_at?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      attribuer_role: {
        Args: { _email: string; _role: Database["public"]["Enums"]["app_role"] }
        Returns: undefined
      }
      creer_adhesion: {
        Args: { _membres: Json; _tuteur: Json }
        Returns: {
          commune: string
          created_at: string
          email: string | null
          formule: string
          id: string
          nom: string
          numero: string
          prenoms: string
          statut: string
          telephone: string
          user_id: string
          whatsapp: string
        }
        SetofOptions: {
          from: "*"
          to: "adhesions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      enregistrer_paiement: {
        Args: {
          _adhesion_id: string
          _lie_a?: string
          _montant: number
          _transaction_id: string
          _type: string
          _user_id: string
        }
        Returns: undefined
      }
      est_bureau: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      lister_comptes_bureau: {
        Args: Record<PropertyKey, never>
        Returns: {
          user_id: string
          email: string
          username: string
          roles: string[]
          force_password_change: boolean
        }[]
      }
      retirer_acces_bureau: {
        Args: { _email: string }
        Returns: boolean
      }
      remplacer_membre: {
        Args: { _adhesion_id: string; _ancien_id: string; _membre: Json }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "bureau" | "adherent"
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
      app_role: ["admin", "bureau", "adherent"],
    },
  },
} as const
