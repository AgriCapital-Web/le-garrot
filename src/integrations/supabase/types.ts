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
          adresse: string
          ayant_droit_adresse: string
          ayant_droit_email: string | null
          ayant_droit_filiation: string
          ayant_droit_nom: string
          ayant_droit_secondaire: string
          ayant_droit_whatsapp: string
          commune: string
          created_at: string
          departement: string
          email: string | null
          effectif_total: number | null
          formule: string
          id: string
          montant_adhesion: number | null
          montant_carences: number | null
          nom: string
          numero: string
          pays_residence: string
          prenoms: string
          residence_type: string
          statut: string
          telephone: string
          telephone_secondaire: string
          tuteur_numero_piece: string
          tuteur_type_piece: string
          user_id: string | null
          validation_note: string
          validation_statut: string
          valide_le: string | null
          valide_par: string | null
          archive_at: string | null
          archive_par: string | null
          motif_archive: string | null
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          adresse?: string
          ayant_droit_adresse?: string
          ayant_droit_email?: string | null
          ayant_droit_filiation?: string
          ayant_droit_nom?: string
          ayant_droit_secondaire?: string
          ayant_droit_whatsapp?: string
          commune?: string
          created_at?: string
          departement?: string
          email?: string | null
          effectif_total?: number | null
          formule: string
          id?: string
          montant_adhesion?: number | null
          montant_carences?: number | null
          nom: string
          numero?: string
          pays_residence?: string
          prenoms: string
          residence_type?: string
          statut?: string
          telephone: string
          telephone_secondaire?: string
          tuteur_numero_piece?: string
          tuteur_type_piece?: string
          user_id?: string | null
          validation_note?: string
          validation_statut?: string
          valide_le?: string | null
          valide_par?: string | null
          archive_at?: string | null
          archive_par?: string | null
          motif_archive?: string | null
          whatsapp?: string
        }
        Update: {
          adresse?: string
          ayant_droit_adresse?: string
          ayant_droit_email?: string | null
          ayant_droit_filiation?: string
          ayant_droit_nom?: string
          ayant_droit_secondaire?: string
          ayant_droit_whatsapp?: string
          commune?: string
          created_at?: string
          departement?: string
          email?: string | null
          effectif_total?: number | null
          formule?: string
          id?: string
          montant_adhesion?: number | null
          montant_carences?: number | null
          nom?: string
          numero?: string
          pays_residence?: string
          prenoms?: string
          residence_type?: string
          statut?: string
          telephone?: string
          telephone_secondaire?: string
          tuteur_numero_piece?: string
          tuteur_type_piece?: string
          user_id?: string | null
          validation_note?: string
          validation_statut?: string
          valide_le?: string | null
          valide_par?: string | null
          archive_at?: string | null
          archive_par?: string | null
          motif_archive?: string | null
          whatsapp?: string
        }
        Relationships: []
      }
      adhesion_documents: {
        Row: {
          adhesion_id: string
          content_type: string
          created_at: string
          document_type: string
          file_name: string
          id: string
          membre_id: string | null
          object_key: string
        }
        Insert: {
          adhesion_id: string
          content_type: string
          created_at?: string
          document_type: string
          file_name: string
          id?: string
          membre_id?: string | null
          object_key: string
        }
        Update: {
          adhesion_id?: string
          content_type?: string
          created_at?: string
          document_type?: string
          file_name?: string
          id?: string
          membre_id?: string | null
          object_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "adhesion_documents_adhesion_id_fkey"
            columns: ["adhesion_id"]
            isOneToOne: false
            referencedRelation: "adhesions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adhesion_documents_membre_id_fkey"
            columns: ["membre_id"]
            isOneToOne: false
            referencedRelation: "membres"
            referencedColumns: ["id"]
          },
        ]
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
          photo_key: string | null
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
          photo_key?: string | null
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
          photo_key?: string | null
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
          numero_piece: string | null
          id: string
          inscrit_le: string
          lien: string
          nom: string
          prenoms: string
          remplace_id: string | null
          statut: string
          retire_at: string | null
          retire_par: string | null
          motif_retrait: string | null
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
          numero_piece?: string | null
          id?: string
          inscrit_le?: string
          lien?: string
          nom: string
          prenoms: string
          remplace_id?: string | null
          statut?: string
          retire_at?: string | null
          retire_par?: string | null
          motif_retrait?: string | null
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
          retire_at?: string | null
          retire_par?: string | null
          motif_retrait?: string | null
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
          adhesion_id: string | null
          created_at: string
          dossier_id: string
          id: string
          montant_par_adherent: number
        }
        ComputedFields: never
        Insert: {
          adhesion_id?: string | null
          created_at?: string
          dossier_id: string
          id?: string
          montant_par_adherent: number
        }
        Update: {
          adhesion_id?: string | null
          created_at?: string
          dossier_id?: string
          id?: string
          montant_par_adherent?: number
        }
        Relationships: [
          {
            foreignKeyName: "reconstitutions_adhesion_id_fkey"
            columns: ["adhesion_id"]
            isOneToOne: false
            referencedRelation: "adhesions"
            referencedColumns: ["id"]
          },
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
      push_subscriptions: {
        Row: { id: string; user_id: string; adhesion_id: string | null; endpoint: string; p256dh: string; auth: string; user_agent: string | null; statut: string; created_at: string; updated_at: string }
        Insert: { id?: string; user_id: string; adhesion_id?: string | null; endpoint: string; p256dh: string; auth: string; user_agent?: string | null; statut?: string; created_at?: string; updated_at?: string }
        Update: { id?: string; user_id?: string; adhesion_id?: string | null; endpoint?: string; p256dh?: string; auth?: string; user_agent?: string | null; statut?: string; created_at?: string; updated_at?: string }
        Relationships: []
      }
      user_roles: {
        Row: {
          force_password_change: boolean
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          force_password_change?: boolean
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          force_password_change?: boolean
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      avis_visiteurs: {
        Row: { id: string; type_visiteur: string; reponses: Json; version_questionnaire: string; page_source: string; created_at: string }
        Insert: { id?: string; type_visiteur: string; reponses: Json; version_questionnaire?: string; page_source?: string; created_at?: string }
        Update: { id?: string; type_visiteur?: string; reponses?: Json; version_questionnaire?: string; page_source?: string; created_at?: string }
        Relationships: []
      }
      actualites: {
        Row: {
          id: string
          media_diaporama: Json
          titre: string
          slug: string
          chapeau: string
          categorie: string
          contenu: Json
          image_couverture: string | null
          image_alt: string
          auteur: string
          statut: string
          a_la_une: boolean
          meta_titre: string | null
          meta_description: string | null
          temps_lecture: number
          publie_le: string | null
          cree_par: string | null
          modifie_par: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          media_diaporama?: Json
          titre: string
          slug: string
          chapeau?: string
          categorie?: string
          contenu?: Json
          image_couverture?: string | null
          image_alt?: string
          auteur?: string
          statut?: string
          a_la_une?: boolean
          meta_titre?: string | null
          meta_description?: string | null
          temps_lecture?: number
          publie_le?: string | null
          cree_par?: string | null
          modifie_par?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          media_diaporama?: Json
          titre?: string
          slug?: string
          chapeau?: string
          categorie?: string
          contenu?: Json
          image_couverture?: string | null
          image_alt?: string
          auteur?: string
          statut?: string
          a_la_une?: boolean
          meta_titre?: string | null
          meta_description?: string | null
          temps_lecture?: number
          publie_le?: string | null
          cree_par?: string | null
          modifie_par?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      journal_operations: {
        Row: { id: string; acteur_id: string; entite: string; entite_id: string; action: string; motif: string; details: Json; created_at: string }
        Insert: { id?: string; acteur_id: string; entite: string; entite_id: string; action: string; motif?: string; details?: Json; created_at?: string }
        Update: { id?: string; acteur_id?: string; entite?: string; entite_id?: string; action?: string; motif?: string; details?: Json; created_at?: string }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      photo_deces_publique: {
        Args: { _dossier_id: string }
        Returns: string
      }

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
          user_id: string | null
          whatsapp: string
        }
        SetofOptions: {
          from: "*"
          to: "adhesions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      creer_adhesion_publique: {
        Args: { _id: string; _tuteur: Json; _membres: Json; _ayant_droit: Json; _documents: Json }
        Returns: Json
      }
      enregistrer_fiche_adhesion_publique: {
        Args: { _adhesion_id: string; _object_key: string; _file_name: string }
        Returns: undefined
      }
      enregistrer_signature_membre: {
        Args: { _adhesion_id: string; _object_key: string; _file_name: string; _content_type: string }
        Returns: undefined
      }
      enregistrer_avis_visiteur: { Args: { _type: string; _reponses: Json; _page?: string }; Returns: string }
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
        Args: { _role: Database["public"]["Enums"]["app_role"]; _user_id: string }
        Returns: boolean
      }
      lier_compte_adhesion: {
        Args: { _numero: string; _telephone: string }
        Returns: string
      }
      lister_deces_valides_publics: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          nom: string
          prenoms: string
          date_deces: string
          date_validation: string
          nombre_reconstitutions: number
        }[]
      }
      lister_deces_annonces_publics_v2: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          membre_id: string
          nom: string
          prenoms: string
          date_deces: string
          date_validation: string
          nombre_reconstitutions: number
        }[]
      }
      preparer_notifications_carence: {
        Args: Record<PropertyKey, never>
        Returns: number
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
      archiver_adhesion: {
        Args: { _adhesion_id: string; _raison: string }
        Returns: boolean
      }
      retirer_membre: {
        Args: { _membre_id: string; _raison: string }
        Returns: boolean
      }
      valider_adhesion: {
        Args: { _adhesion_id: string; _decision: string; _note?: string; _object_key?: string | null; _file_name?: string | null }
        Returns: undefined
      }
      modifier_adhesion_bureau: { Args: { _adhesion_id: string; _patch: Json }; Returns: undefined }
      modifier_membre_bureau: { Args: { _membre_id: string; _nom: string; _prenoms: string; _type_piece: string; _numero_piece: string; _raison: string }; Returns: undefined }
      restaurer_adhesion: { Args: { _adhesion_id: string }; Returns: boolean }
      annuler_pret_bureau: { Args: { _pret_id: string; _raison: string }; Returns: undefined }
      verifier_membre_public: {
        Args: { _membre_id: string }
        Returns: Json
      }
      modifier_profil_membre: {
        Args: { _telephone: string; _whatsapp: string; _telephone_secondaire: string; _email: string; _photo_key?: string | null; _photo_file_name?: string | null; _photo_content_type?: string | null }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "bureau" | "adherent" | "super_admin"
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
