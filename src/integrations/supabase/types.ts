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
      event_gifts: {
        Row: {
          amount: number
          box_number: number
          claimed_at: string | null
          currency: string
          event_id: string
          gift_name: string
          guest_email: string | null
          guest_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          box_number: number
          claimed_at?: string | null
          currency: string
          event_id: string
          gift_name: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
        }
        Update: {
          amount?: number
          box_number?: number
          claimed_at?: string | null
          currency?: string
          event_id?: string
          gift_name?: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_gifts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          closed_at: string | null
          confirmed_at: string | null
          created_at: string
          currency: string
          event_date: string
          guest_count: number
          guest_names: string[]
          id: string
          name: string
          occasion: string
          returned_usd: number
          service_fee_usd: number
          share_token: string | null
          spent_usd: number | null
          status: string
          total_budget: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          event_date: string
          guest_count: number
          guest_names?: string[]
          id?: string
          name: string
          occasion: string
          returned_usd?: number
          service_fee_usd?: number
          share_token?: string | null
          spent_usd?: number | null
          status?: string
          total_budget: number
          user_id: string
        }
        Update: {
          closed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          event_date?: string
          guest_count?: number
          guest_names?: string[]
          id?: string
          name?: string
          occasion?: string
          returned_usd?: number
          service_fee_usd?: number
          share_token?: string | null
          spent_usd?: number | null
          status?: string
          total_budget?: number
          user_id?: string
        }
        Relationships: []
      }
      wallet_refund_items: {
        Row: {
          allocation_order: number
          amount_cents: number
          created_at: string
          id: string
          refund_request_id: string
          status: string
          stripe_refund_id: string | null
          top_up_id: string
        }
        ComputedFields: never
        Insert: {
          allocation_order?: number
          amount_cents: number
          created_at?: string
          id?: string
          refund_request_id: string
          status?: string
          stripe_refund_id?: string | null
          top_up_id: string
        }
        Update: {
          allocation_order?: number
          amount_cents?: number
          created_at?: string
          id?: string
          refund_request_id?: string
          status?: string
          stripe_refund_id?: string | null
          top_up_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_refund_items_refund_request_id_fkey"
            columns: ["refund_request_id"]
            isOneToOne: false
            referencedRelation: "wallet_refund_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_refund_items_top_up_id_fkey"
            columns: ["top_up_id"]
            isOneToOne: false
            referencedRelation: "wallet_top_ups"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_refund_requests: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id: string
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_top_ups: {
        Row: {
          amount_cents: number
          created_at: string
          credited_at: string | null
          currency: string
          id: string
          refunded_cents: number
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          credited_at?: string | null
          currency?: string
          id: string
          refunded_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          credited_at?: string | null
          currency?: string
          id?: string
          refunded_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string
          event_id: string | null
          id: string
          original_amount: number | null
          original_currency: string | null
          refund_request_id: string | null
          returned_event_id: string | null
          service_fee_event_id: string | null
          stripe_session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description: string
          event_id?: string | null
          id?: string
          original_amount?: number | null
          original_currency?: string | null
          refund_request_id?: string | null
          returned_event_id?: string | null
          service_fee_event_id?: string | null
          stripe_session_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          event_id?: string | null
          id?: string
          original_amount?: number | null
          original_currency?: string | null
          refund_request_id?: string | null
          returned_event_id?: string | null
          service_fee_event_id?: string | null
          stripe_session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_refund_request_id_fkey"
            columns: ["refund_request_id"]
            isOneToOne: true
            referencedRelation: "wallet_refund_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_returned_event_id_fkey"
            columns: ["returned_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_service_fee_event_id_fkey"
            columns: ["service_fee_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          currency: string
          refund_hold: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          currency?: string
          refund_hold?: number
          user_id: string
        }
        Update: {
          balance?: number
          currency?: string
          refund_hold?: number
          user_id?: string
        }
        Relationships: []
      }
      welcome_messages: {
        Row: {
          created_at: string
          generation_day: string
          id: string
          message: string
          state: string
          status_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          generation_day: string
          id?: string
          message?: string
          state?: string
          status_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          generation_day?: string
          id?: string
          message?: string
          state?: string
          status_key?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      begin_wallet_refund: {
        Args: { p_amount_cents: number; p_request_id: string }
        Returns: string
      }
      begin_wallet_refund_ordered: {
        Args: { p_amount_cents: number; p_request_id: string }
        Returns: string
      }
      claim_mystery_gift: {
        Args: {
          p_box: number
          p_email: string
          p_name: string
          p_token: string
        }
        Returns: Json
      }
      close_mystery_event_internal: {
        Args: { p_event_id: string }
        Returns: Json
      }
      close_owner_event: { Args: { p_event_id: string }; Returns: Json }
      confirm_mystery_event: {
        Args: { p_event_id: string; p_gift_names: string[] }
        Returns: Json
      }
      credit_stripe_top_up: {
        Args: {
          p_amount_cents: number
          p_currency: string
          p_session_id: string
          p_top_up_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      mystery_game: { Args: { p_token: string }; Returns: Json }
      reject_wallet_refund_item: {
        Args: { p_amount_cents: number; p_item_id: string }
        Returns: boolean
      }
      reserve_welcome_message: {
        Args: { p_timezone: string; p_user_id: string }
        Returns: Json
      }
      settle_wallet_refund_item: {
        Args: {
          p_amount_cents: number
          p_item_id: string
          p_payment_intent_id: string
          p_status: string
          p_stripe_refund_id: string
        }
        Returns: boolean
      }
      wallet_summary: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
