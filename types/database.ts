/**
 * @file Supabase Database Types - Strict compile-time schema definitions synchronized 1:1 with supabase/migrations/ (regenerable via Supabase CLI).
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      ai_plan_subscriptions: {
        Row: {
          id: string;
          profile_id: string;
          plan: "starter" | "pro" | "business";
          amount: number;
          daily_limit: number;
          status: Database["public"]["Enums"]["payment_status"];
          provider: string;
          external_reference: string;
          payment_url: string | null;
          period_start: string | null;
          period_end: string | null;
          paid_at: string | null;
          raw_webhook_payload: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          plan: "starter" | "pro" | "business";
          amount: number;
          daily_limit: number;
          status?: Database["public"]["Enums"]["payment_status"];
          provider: string;
          external_reference: string;
          payment_url?: string | null;
          period_start?: string | null;
          period_end?: string | null;
          paid_at?: string | null;
          raw_webhook_payload?: Json | null;
          created_at?: string;
        };
        Update: {
          status?: Database["public"]["Enums"]["payment_status"];
          period_start?: string | null;
          period_end?: string | null;
          paid_at?: string | null;
          raw_webhook_payload?: Json | null;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          action: string;
          admin_id: string;
          created_at: string;
          id: string;
          payload: Json;
          target_id: string;
          target_table: string;
        };
        Insert: {
          action: string;
          admin_id: string;
          created_at?: string;
          id?: string;
          payload?: Json;
          target_id: string;
          target_table: string;
        };
        Update: {
          action?: string;
          admin_id?: string;
          created_at?: string;
          id?: string;
          payload?: Json;
          target_id?: string;
          target_table?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_audit_logs_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      commodities: {
        Row: {
          created_at: string;
          default_delivery_per_kg: number;
          default_floor_cost_per_kg: number;
          grading_rubric: Json;
          id: string;
          is_active: boolean;
          name: string;
          shelf_life_hours: Json;
          slug: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          default_delivery_per_kg: number;
          default_floor_cost_per_kg: number;
          grading_rubric: Json;
          id?: string;
          is_active?: boolean;
          name: string;
          shelf_life_hours: Json;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          default_delivery_per_kg?: number;
          default_floor_cost_per_kg?: number;
          grading_rubric?: Json;
          id?: string;
          is_active?: boolean;
          name?: string;
          shelf_life_hours?: Json;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      gradings: {
        Row: {
          admin_corrected_by: string | null;
          admin_correction_note: string | null;
          confidence_pct: number;
          created_at: string;
          downgraded_by_safety_rule: boolean;
          effective_grade: Database["public"]["Enums"]["grade_level"] | null;
          estimated_remaining_hours: number | null;
          id: string;
          is_valid_photo: boolean;
          lot_id: string;
          model_name: string;
          photo_id: string;
          raw_grade: Database["public"]["Enums"]["grade_level"] | null;
          raw_response: Json | null;
          reasons: Json;
          rejection_reason: string | null;
          rubric_version: string;
        };
        Insert: {
          admin_corrected_by?: string | null;
          admin_correction_note?: string | null;
          confidence_pct: number;
          created_at?: string;
          downgraded_by_safety_rule?: boolean;
          effective_grade?: Database["public"]["Enums"]["grade_level"] | null;
          estimated_remaining_hours?: number | null;
          id?: string;
          is_valid_photo: boolean;
          lot_id: string;
          model_name: string;
          photo_id: string;
          raw_grade?: Database["public"]["Enums"]["grade_level"] | null;
          raw_response?: Json | null;
          reasons?: Json;
          rejection_reason?: string | null;
          rubric_version: string;
        };
        Update: {
          admin_corrected_by?: string | null;
          admin_correction_note?: string | null;
          confidence_pct?: number;
          created_at?: string;
          downgraded_by_safety_rule?: boolean;
          effective_grade?: Database["public"]["Enums"]["grade_level"] | null;
          estimated_remaining_hours?: number | null;
          id?: string;
          is_valid_photo?: boolean;
          lot_id?: string;
          model_name?: string;
          photo_id?: string;
          raw_grade?: Database["public"]["Enums"]["grade_level"] | null;
          raw_response?: Json | null;
          reasons?: Json;
          rejection_reason?: string | null;
          rubric_version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "gradings_admin_corrected_by_fkey";
            columns: ["admin_corrected_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gradings_lot_id_fkey";
            columns: ["lot_id"];
            isOneToOne: false;
            referencedRelation: "lots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gradings_photo_id_fkey";
            columns: ["photo_id"];
            isOneToOne: false;
            referencedRelation: "lot_photos";
            referencedColumns: ["id"];
          },
        ];
      };
      inspections: {
        Row: {
          created_at: string;
          decision: Database["public"]["Enums"]["inspection_decision"];
          id: string;
          inspector_id: string;
          notes: string | null;
          order_id: string;
          photo_paths: string[];
          reason_code: string | null;
        };
        Insert: {
          created_at?: string;
          decision: Database["public"]["Enums"]["inspection_decision"];
          id?: string;
          inspector_id: string;
          notes?: string | null;
          order_id: string;
          photo_paths?: string[];
          reason_code?: string | null;
        };
        Update: {
          created_at?: string;
          decision?: Database["public"]["Enums"]["inspection_decision"];
          id?: string;
          inspector_id?: string;
          notes?: string | null;
          order_id?: string;
          photo_paths?: string[];
          reason_code?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inspections_inspector_id_fkey";
            columns: ["inspector_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inspections_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: true;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      locations: {
        Row: {
          address_note: string | null;
          created_at: string;
          district: string | null;
          id: string;
          is_primary: boolean;
          label: string;
          owner_id: string;
          point: unknown;
          regency: string;
        };
        Insert: {
          address_note?: string | null;
          created_at?: string;
          district?: string | null;
          id?: string;
          is_primary?: boolean;
          label: string;
          owner_id: string;
          point: unknown;
          regency: string;
        };
        Update: {
          address_note?: string | null;
          created_at?: string;
          district?: string | null;
          id?: string;
          is_primary?: boolean;
          label?: string;
          owner_id?: string;
          point?: unknown;
          regency?: string;
        };
        Relationships: [
          {
            foreignKeyName: "locations_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lot_photos: {
        Row: {
          capture_point: unknown | null;
          captured_at: string;
          created_at: string;
          height_px: number | null;
          id: string;
          is_primary: boolean;
          lot_id: string;
          perceptual_hash: string;
          size_bytes: number | null;
          storage_path: string;
          width_px: number | null;
        };
        Insert: {
          capture_point?: unknown | null;
          captured_at?: string;
          created_at?: string;
          height_px?: number | null;
          id?: string;
          is_primary?: boolean;
          lot_id: string;
          perceptual_hash: string;
          size_bytes?: number | null;
          storage_path: string;
          width_px?: number | null;
        };
        Update: {
          capture_point?: unknown | null;
          captured_at?: string;
          created_at?: string;
          height_px?: number | null;
          id?: string;
          is_primary?: boolean;
          lot_id?: string;
          perceptual_hash?: string;
          size_bytes?: number | null;
          storage_path?: string;
          width_px?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "lot_photos_lot_id_fkey";
            columns: ["lot_id"];
            isOneToOne: false;
            referencedRelation: "lots";
            referencedColumns: ["id"];
          },
        ];
      };
      lots: {
        Row: {
          auto_price_agreed_at: string | null;
          available_weight_kg: number;
          code: string;
          commodity_id: string;
          created_at: string;
          current_grade: Database["public"]["Enums"]["grade_level"] | null;
          expires_at: string | null;
          farmer_id: string;
          final_price_per_kg: number | null;
          floor_price_per_kg: number | null;
          grade_price_schedule: Json | null;
          harvested_at: string;
          id: string;
          initial_weight_kg: number;
          last_grade_updated_at: string | null;
          location_id: string;
          next_grade_at: string | null;
          price_breakdown: Json | null;
          published_at: string | null;
          recommended_price_per_kg: number | null;
          remaining_fresh_hours: number | null;
          status: Database["public"]["Enums"]["lot_status"];
          storage_condition: Database["public"]["Enums"]["storage_condition"];
          updated_at: string;
          variety: string | null;
        };
        Insert: {
          auto_price_agreed_at?: string | null;
          available_weight_kg: number;
          code: string;
          commodity_id: string;
          created_at?: string;
          current_grade?: Database["public"]["Enums"]["grade_level"] | null;
          expires_at?: string | null;
          farmer_id: string;
          final_price_per_kg?: number | null;
          floor_price_per_kg?: number | null;
          grade_price_schedule?: Json | null;
          harvested_at: string;
          id?: string;
          initial_weight_kg: number;
          last_grade_updated_at?: string | null;
          location_id: string;
          next_grade_at?: string | null;
          price_breakdown?: Json | null;
          published_at?: string | null;
          recommended_price_per_kg?: number | null;
          remaining_fresh_hours?: number | null;
          status?: Database["public"]["Enums"]["lot_status"];
          storage_condition?: Database["public"]["Enums"]["storage_condition"];
          updated_at?: string;
          variety?: string | null;
        };
        Update: {
          auto_price_agreed_at?: string | null;
          available_weight_kg?: number;
          code?: string;
          commodity_id?: string;
          created_at?: string;
          current_grade?: Database["public"]["Enums"]["grade_level"] | null;
          expires_at?: string | null;
          farmer_id?: string;
          final_price_per_kg?: number | null;
          floor_price_per_kg?: number | null;
          grade_price_schedule?: Json | null;
          harvested_at?: string;
          id?: string;
          initial_weight_kg?: number;
          last_grade_updated_at?: string | null;
          location_id?: string;
          next_grade_at?: string | null;
          price_breakdown?: Json | null;
          published_at?: string | null;
          recommended_price_per_kg?: number | null;
          remaining_fresh_hours?: number | null;
          status?: Database["public"]["Enums"]["lot_status"];
          storage_condition?: Database["public"]["Enums"]["storage_condition"];
          updated_at?: string;
          variety?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lots_commodity_id_fkey";
            columns: ["commodity_id"];
            isOneToOne: false;
            referencedRelation: "commodities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lots_farmer_id_fkey";
            columns: ["farmer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lots_location_id_fkey";
            columns: ["location_id"];
            isOneToOne: false;
            referencedRelation: "locations";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          buyer_id: string;
          buyer_note: string | null;
          buyer_photo_confirmed_at: string | null;
          buyer_photo_reject_reason: string | null;
          completed_at: string | null;
          confirmed_at: string | null;
          created_at: string;
          delivery_address: string | null;
          delivery_distance_km: number | null;
          delivery_fee_estimated: number;
          delivery_fee_final: number;
          delivery_method: Database["public"]["Enums"]["delivery_method"];
          farmer_id: string;
          freshness_photo_note: string | null;
          freshness_photo_path: string | null;
          freshness_photo_uploaded_at: string | null;
          id: string;
          lot_id: string;
          order_code: string;
          paid_at: string | null;
          payment_due_at: string | null;
          quantity_kg: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_amount: number;
          total_amount: number;
          unit_price_per_kg: number;
          updated_at: string;
        };
        Insert: {
          buyer_id: string;
          buyer_note?: string | null;
          buyer_photo_confirmed_at?: string | null;
          buyer_photo_reject_reason?: string | null;
          completed_at?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          delivery_address?: string | null;
          delivery_distance_km?: number | null;
          delivery_fee_estimated?: number;
          delivery_fee_final?: number;
          delivery_method?: Database["public"]["Enums"]["delivery_method"];
          farmer_id: string;
          freshness_photo_note?: string | null;
          freshness_photo_path?: string | null;
          freshness_photo_uploaded_at?: string | null;
          id?: string;
          lot_id: string;
          order_code: string;
          paid_at?: string | null;
          payment_due_at?: string | null;
          quantity_kg: number;
          status?: Database["public"]["Enums"]["order_status"];
          subtotal_amount?: number;
          total_amount: number;
          unit_price_per_kg: number;
          updated_at?: string;
        };
        Update: {
          buyer_id?: string;
          buyer_note?: string | null;
          buyer_photo_confirmed_at?: string | null;
          buyer_photo_reject_reason?: string | null;
          completed_at?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          delivery_address?: string | null;
          delivery_distance_km?: number | null;
          delivery_fee_estimated?: number;
          delivery_fee_final?: number;
          delivery_method?: Database["public"]["Enums"]["delivery_method"];
          farmer_id?: string;
          freshness_photo_note?: string | null;
          freshness_photo_path?: string | null;
          freshness_photo_uploaded_at?: string | null;
          id?: string;
          lot_id?: string;
          order_code?: string;
          paid_at?: string | null;
          payment_due_at?: string | null;
          quantity_kg?: number;
          status?: Database["public"]["Enums"]["order_status"];
          subtotal_amount?: number;
          total_amount?: number;
          unit_price_per_kg?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey";
            columns: ["buyer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_farmer_id_fkey";
            columns: ["farmer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_lot_id_fkey";
            columns: ["lot_id"];
            isOneToOne: false;
            referencedRelation: "lots";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          created_at: string;
          external_reference: string;
          id: string;
          order_id: string;
          paid_at: string | null;
          payment_url: string | null;
          proof_note: string | null;
          proof_storage_path: string | null;
          proof_uploaded_at: string | null;
          provider: string;
          raw_webhook_payload: Json | null;
          status: Database["public"]["Enums"]["payment_status"];
        };
        Insert: {
          amount: number;
          created_at?: string;
          external_reference: string;
          id?: string;
          order_id: string;
          paid_at?: string | null;
          payment_url?: string | null;
          proof_note?: string | null;
          proof_storage_path?: string | null;
          proof_uploaded_at?: string | null;
          provider: string;
          raw_webhook_payload?: Json | null;
          status?: Database["public"]["Enums"]["payment_status"];
        };
        Update: {
          amount?: number;
          created_at?: string;
          external_reference?: string;
          id?: string;
          order_id?: string;
          paid_at?: string | null;
          payment_url?: string | null;
          proof_note?: string | null;
          proof_storage_path?: string | null;
          proof_uploaded_at?: string | null;
          provider?: string;
          raw_webhook_payload?: Json | null;
          status?: Database["public"]["Enums"]["payment_status"];
        };
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_contacts: {
        Row: {
          bank_account_holder: string | null;
          bank_account_number: string | null;
          bank_name: string | null;
          notes: string | null;
          phone: string | null;
          profile_id: string;
          qris_image_path: string | null;
          updated_at: string;
          whatsapp_number: string | null;
        };
        Insert: {
          bank_account_holder?: string | null;
          bank_account_number?: string | null;
          bank_name?: string | null;
          notes?: string | null;
          phone?: string | null;
          profile_id: string;
          qris_image_path?: string | null;
          updated_at?: string;
          whatsapp_number?: string | null;
        };
        Update: {
          bank_account_holder?: string | null;
          bank_account_number?: string | null;
          bank_name?: string | null;
          notes?: string | null;
          phone?: string | null;
          profile_id?: string;
          qris_image_path?: string | null;
          updated_at?: string;
          whatsapp_number?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profile_contacts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          ai_quota_monthly: number;
          ai_quota_used: number;
          ai_daily_used: number;
          ai_daily_date: string | null;
          avatar_path: string | null;
          buyer_segment: string | null;
          created_at: string;
          farmer_group: string | null;
          full_name: string;
          id: string;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
          verification_status: Database["public"]["Enums"]["verification_status"];
        };
        Insert: {
          ai_quota_monthly?: number;
          ai_quota_used?: number;
          ai_daily_used?: number;
          ai_daily_date?: string | null;
          avatar_path?: string | null;
          buyer_segment?: string | null;
          created_at?: string;
          farmer_group?: string | null;
          full_name?: string;
          id: string;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Update: {
          ai_quota_monthly?: number;
          ai_quota_used?: number;
          ai_daily_used?: number;
          ai_daily_date?: string | null;
          avatar_path?: string | null;
          buyer_segment?: string | null;
          created_at?: string;
          farmer_group?: string | null;
          full_name?: string;
          id?: string;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
        };
        Relationships: [];
      };
      reference_prices: {
        Row: {
          commodity_id: string;
          created_at: string;
          effective_date: string;
          id: string;
          price_per_kg: number;
          regency: string;
          supply_factor: number;
          updated_by: string | null;
        };
        Insert: {
          commodity_id: string;
          created_at?: string;
          effective_date?: string;
          id?: string;
          price_per_kg: number;
          regency: string;
          supply_factor?: number;
          updated_by?: string | null;
        };
        Update: {
          commodity_id?: string;
          created_at?: string;
          effective_date?: string;
          id?: string;
          price_per_kg?: number;
          regency?: string;
          supply_factor?: number;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reference_prices_commodity_id_fkey";
            columns: ["commodity_id"];
            isOneToOne: false;
            referencedRelation: "commodities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reference_prices_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_ai_quota_status: {
        Args: Record<PropertyKey, never>;
        Returns: {
          daily_limit: number;
          used_today: number;
          active_plan: "starter" | "pro" | "business" | null;
          plan_ends_at: string | null;
        }[];
      };
      consume_ai_quota: { Args: Record<PropertyKey, never>; Returns: number };
      refund_ai_quota: { Args: { p_profile_id: string }; Returns: undefined };
      get_map_seller_markers: {
        Args: {
          p_min_lng: number;
          p_min_lat: number;
          p_max_lng: number;
          p_max_lat: number;
          p_user_lng?: number | null;
          p_user_lat?: number | null;
          p_radius_km?: number | null;
          p_commodities?: string[] | null;
          p_grades?: Database["public"]["Enums"]["grade_level"][] | null;
          p_min_price?: number | null;
          p_max_price?: number | null;
          p_regency?: string | null;
          p_search?: string | null;
        };
        Returns: {
          location_id: string;
          seller_id: string;
          seller_name: string;
          farmer_group: string | null;
          is_verified: boolean;
          location_label: string;
          regency: string;
          district: string | null;
          lng: number;
          lat: number;
          best_grade: Database["public"]["Enums"]["grade_level"];
          active_lot_count: number;
          min_price_per_kg: number;
          distance_km: number | null;
          has_fresh_lot: boolean;
          lots: Json;
        }[];
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      process_lot_grade_decay: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      release_lot_stock: {
        Args: {
          p_order_id: string;
        };
        Returns: boolean;
      };
      reserve_lot_stock: {
        Args: {
          p_lot_id: string;
          p_quantity_kg: number;
          p_buyer_note?: string | null;
        };
        Returns: {
          order_id: string;
          order_code: string;
          total_amount: number;
        }[];
      };
      shares_confirmed_order: {
        Args: {
          p_target_profile_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      delivery_method: "pickup" | "farmer_delivery";
      grade_level: "A" | "B" | "C" | "D";
      inspection_decision: "accepted" | "rejected";
      lot_status:
        | "draft"
        | "graded"
        | "published"
        | "ordered"
        | "completed"
        | "rejected"
        | "expired";
      order_status:
        | "pending_farmer"
        | "awaiting_buyer_photo_confirm"
        | "pending_payment"
        | "paid"
        | "accepted"
        | "rejected"
        | "cancelled";
      payment_status: "pending" | "paid" | "expired" | "failed" | "refunded";
      storage_condition: "cold_storage" | "shaded_room" | "open_heat";
      user_role: "farmer" | "buyer" | "admin";
      verification_status: "pending" | "verified" | "rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
