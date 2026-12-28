export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Generated from the migrations. Regenerate with: npx supabase gen types typescript --project-id <id> */
export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      campaign_daily_stats: {
        Row: {
          campaign_id: string;
          day: string;
          views: number;
          shares: number;
        };
        Insert: {
          campaign_id: string;
          day?: string;
          views?: number;
          shares?: number;
        };
        Update: {
          campaign_id?: string;
          day?: string;
          views?: number;
          shares?: number;
        };
        Relationships: [
          { foreignKeyName: "campaign_daily_stats_campaign_id_fkey"; columns: ["campaign_id"]; isOneToOne: false; referencedRelation: "campaigns"; referencedColumns: ["id"] },
        ];
      };
      campaign_items: {
        Row: {
          id: string;
          campaign_id: string;
          title: string;
          description: string | null;
          item_type: string;
          target_amount: number;
          image_url: string | null;
          external_product_url: string | null;
          display_order: number;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          campaign_id: string;
          title: string;
          description?: string | null;
          item_type: string;
          target_amount: number;
          image_url?: string | null;
          external_product_url?: string | null;
          display_order?: number;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          campaign_id?: string;
          title?: string;
          description?: string | null;
          item_type?: string;
          target_amount?: number;
          image_url?: string | null;
          external_product_url?: string | null;
          display_order?: number;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "campaign_items_campaign_id_fkey"; columns: ["campaign_id"]; isOneToOne: false; referencedRelation: "campaigns"; referencedColumns: ["id"] },
        ];
      };
      campaign_reports: {
        Row: {
          id: string;
          campaign_id: string;
          reporter_contact: string | null;
          reason: string;
          description: string | null;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          campaign_id: string;
          reporter_contact?: string | null;
          reason: string;
          description?: string | null;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          campaign_id?: string;
          reporter_contact?: string | null;
          reason?: string;
          description?: string | null;
          status?: string;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "campaign_reports_campaign_id_fkey"; columns: ["campaign_id"]; isOneToOne: false; referencedRelation: "campaigns"; referencedColumns: ["id"] },
        ];
      };
      campaigns: {
        Row: {
          id: string;
          owner_id: string;
          title: string;
          slug: string;
          description: string | null;
          campaign_type: string;
          event_category: string | null;
          target_amount: number;
          currency: string;
          cover_image_url: string | null;
          visibility: string;
          status: string;
          show_contributor_names: boolean;
          show_contribution_amounts: boolean;
          thank_you_message: string | null;
          event_date: string | null;
          location: string | null;
          deadline: string | null;
          is_demo: boolean;
          verification_status: string;
          published_at: string | null;
          created_at: string;
          updated_at: string;
          payout_method: string | null;
          payout_number: string | null;
          payout_name: string | null;
        };
        Insert: {
          id?: string;
          owner_id: string;
          title: string;
          slug: string;
          description?: string | null;
          campaign_type: string;
          event_category?: string | null;
          target_amount: number;
          currency?: string;
          cover_image_url?: string | null;
          visibility?: string;
          status?: string;
          show_contributor_names?: boolean;
          show_contribution_amounts?: boolean;
          thank_you_message?: string | null;
          event_date?: string | null;
          location?: string | null;
          deadline?: string | null;
          is_demo?: boolean;
          verification_status?: string;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
          payout_method?: string | null;
          payout_number?: string | null;
          payout_name?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string;
          title?: string;
          slug?: string;
          description?: string | null;
          campaign_type?: string;
          event_category?: string | null;
          target_amount?: number;
          currency?: string;
          cover_image_url?: string | null;
          visibility?: string;
          status?: string;
          show_contributor_names?: boolean;
          show_contribution_amounts?: boolean;
          thank_you_message?: string | null;
          event_date?: string | null;
          location?: string | null;
          deadline?: string | null;
          is_demo?: boolean;
          verification_status?: string;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
          payout_method?: string | null;
          payout_number?: string | null;
          payout_name?: string | null;
        };
        Relationships: [
          { foreignKeyName: "campaigns_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      contribution_thanks: {
        Row: {
          contribution_id: string;
          thanked_at: string;
        };
        Insert: {
          contribution_id: string;
          thanked_at?: string;
        };
        Update: {
          contribution_id?: string;
          thanked_at?: string;
        };
        Relationships: [
          { foreignKeyName: "contribution_thanks_contribution_id_fkey"; columns: ["contribution_id"]; isOneToOne: true; referencedRelation: "contributions"; referencedColumns: ["id"] },
        ];
      };
      contributions: {
        Row: {
          id: string;
          campaign_id: string;
          campaign_item_id: string | null;
          contributor_name: string;
          contributor_email: string | null;
          contributor_phone: string | null;
          amount: number;
          currency: string;
          message: string | null;
          is_anonymous: boolean;
          status: string;
          is_demo: boolean;
          created_at: string;
          confirmed_at: string | null;
        };
        Insert: {
          id?: string;
          campaign_id: string;
          campaign_item_id?: string | null;
          contributor_name: string;
          contributor_email?: string | null;
          contributor_phone?: string | null;
          amount: number;
          currency: string;
          message?: string | null;
          is_anonymous?: boolean;
          status?: string;
          is_demo?: boolean;
          created_at?: string;
          confirmed_at?: string | null;
        };
        Update: {
          id?: string;
          campaign_id?: string;
          campaign_item_id?: string | null;
          contributor_name?: string;
          contributor_email?: string | null;
          contributor_phone?: string | null;
          amount?: number;
          currency?: string;
          message?: string | null;
          is_anonymous?: boolean;
          status?: string;
          is_demo?: boolean;
          created_at?: string;
          confirmed_at?: string | null;
        };
        Relationships: [
          { foreignKeyName: "contributions_campaign_id_fkey"; columns: ["campaign_id"]; isOneToOne: false; referencedRelation: "campaigns"; referencedColumns: ["id"] },
          { foreignKeyName: "contributions_campaign_item_id_fkey"; columns: ["campaign_item_id"]; isOneToOne: false; referencedRelation: "campaign_items"; referencedColumns: ["id"] },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          message: string;
          notification_type: string;
          link: string | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          message: string;
          notification_type?: string;
          link?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          message?: string;
          notification_type?: string;
          link?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: "notifications_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      payment_events: {
        Row: {
          id: string;
          provider_name: string;
          provider_event_id: string;
          provider_reference: string;
          reported_status: string;
          outcome: string;
          received_at: string;
        };
        Insert: {
          id?: string;
          provider_name: string;
          provider_event_id: string;
          provider_reference: string;
          reported_status: string;
          outcome: string;
          received_at?: string;
        };
        Update: {
          id?: string;
          provider_name?: string;
          provider_event_id?: string;
          provider_reference?: string;
          reported_status?: string;
          outcome?: string;
          received_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          email: string | null;
          phone: string | null;
          avatar_url: string | null;
          preferred_language: string;
          role: string;
          notify_on_contribution: boolean;
          notify_by_email: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          email?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          preferred_language?: string;
          role?: string;
          notify_on_contribution?: boolean;
          notify_by_email?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          email?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          preferred_language?: string;
          role?: string;
          notify_on_contribution?: boolean;
          notify_by_email?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      settlement_profiles: {
        Row: {
          id: string;
          owner_id: string;
          provider_name: string;
          provider_account_reference: string;
          verification_status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          provider_name: string;
          provider_account_reference: string;
          verification_status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          provider_name?: string;
          provider_account_reference?: string;
          verification_status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "settlement_profiles_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      transactions: {
        Row: {
          id: string;
          contribution_id: string;
          provider_name: string;
          provider_reference: string;
          provider_transaction_id: string | null;
          payment_method: string;
          amount: number;
          currency: string;
          status: string;
          idempotency_key: string;
          failure_reason: string | null;
          is_demo: boolean;
          created_at: string;
          updated_at: string;
          confirmed_at: string | null;
        };
        Insert: {
          id?: string;
          contribution_id: string;
          provider_name: string;
          provider_reference: string;
          provider_transaction_id?: string | null;
          payment_method: string;
          amount: number;
          currency: string;
          status?: string;
          idempotency_key: string;
          failure_reason?: string | null;
          is_demo?: boolean;
          created_at?: string;
          updated_at?: string;
          confirmed_at?: string | null;
        };
        Update: {
          id?: string;
          contribution_id?: string;
          provider_name?: string;
          provider_reference?: string;
          provider_transaction_id?: string | null;
          payment_method?: string;
          amount?: number;
          currency?: string;
          status?: string;
          idempotency_key?: string;
          failure_reason?: string | null;
          is_demo?: boolean;
          created_at?: string;
          updated_at?: string;
          confirmed_at?: string | null;
        };
        Relationships: [
          { foreignKeyName: "transactions_contribution_id_fkey"; columns: ["contribution_id"]; isOneToOne: true; referencedRelation: "contributions"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: {
      campaign_item_progress: {
        Row: {
          campaign_item_id: string | null;
          campaign_id: string | null;
          raised_amount: number | null;
          successful_count: number | null;
        };
        Relationships: [];
      };
      campaign_progress: {
        Row: {
          campaign_id: string | null;
          raised_amount: number | null;
          successful_count: number | null;
          pending_count: number | null;
          failed_count: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      admin_attention: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_overview: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_set_campaign_status: {
        Args: { p_campaign_id: string; p_status: string; p_note?: string | null };
        Returns: undefined;
      };
      admin_set_verification: {
        Args: { p_campaign_id: string; p_status: string };
        Returns: undefined;
      };
      admin_update_report: {
        Args: { p_report_id: string; p_status: string };
        Returns: undefined;
      };
      confirm_direct_contribution: {
        Args: { p_contribution_id: string; p_received: boolean };
        Returns: Json;
      };
      get_campaign_payout: {
        Args: { p_slug: string };
        Returns: Json;
      };
      server_gift_alert: {
        Args: { p_server_secret: string; p_reference: string };
        Returns: {
          owner_id: string; owner_name: string | null; owner_email: string | null; owner_phone: string | null; payout_number: string | null;
          wants_alerts: boolean; wants_email: boolean; campaign_title: string; gift_title: string | null; giver: string;
          amount: number; currency: string; contribution_id: string;
        }[];
      };
      server_pending_reminders: {
        Args: { p_server_secret: string };
        Returns: {
          owner_id: string; owner_name: string | null; owner_email: string | null; owner_phone: string | null; payout_number: string | null;
          wants_email: boolean; pending_count: number;
        }[];
      };
      server_log_alert: {
        Args: { p_server_secret: string; p_owner: string; p_contribution: string; p_kind: string; p_channel: string; p_ok: boolean; p_detail: string };
        Returns: undefined;
      };
      server_issue_payout_code: {
        Args: { p_server_secret: string; p_user: string; p_phone: string };
        Returns: string;
      };
      verify_payout_code: {
        Args: { p_phone: string; p_code: string };
        Returns: boolean;
      };
      payout_number_verified: {
        Args: { p_phone: string };
        Returns: boolean;
      };
      get_payment_status: {
        Args: { p_reference: string };
        Returns: Json;
      };
      get_public_campaign: {
        Args: { p_slug: string };
        Returns: Json;
      };
      get_receipt: {
        Args: { p_reference: string };
        Returns: Json;
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      list_public_campaigns: {
        Args: { p_type?: string | null; p_search?: string | null; p_limit?: number | null; p_include_demo?: boolean | null };
        Returns: Json;
      };
      record_payment_result: {
        Args: { p_server_secret: string; p_provider_name: string; p_provider_event_id: string; p_provider_reference: string; p_status: string; p_provider_transaction_id?: string | null; p_amount?: number | null; p_currency?: string | null; p_failure_reason?: string | null };
        Returns: Json;
      };
      report_campaign: {
        Args: { p_slug: string; p_reason: string; p_description: string; p_contact: string };
        Returns: undefined;
      };
      start_contribution: {
        Args: { p_server_secret: string; p_slug: string; p_campaign_item_id: string; p_amount: number; p_contributor_name: string; p_contributor_email: string; p_contributor_phone: string; p_message: string; p_is_anonymous: boolean; p_payment_method: string; p_provider_name: string; p_idempotency_key: string };
        Returns: Json;
      };
      track_campaign_event: {
        Args: { p_slug: string; p_kind: string };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

