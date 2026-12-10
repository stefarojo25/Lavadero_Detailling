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
      appointments: {
        Row: {
          assigned_to: string | null
          business_id: string
          client_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          notes: string | null
          order_id: string | null
          service_id: string | null
          starts_at: string
          status: string
          updated_at: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          business_id: string
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          notes?: string | null
          order_id?: string | null
          service_id?: string | null
          starts_at: string
          status?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          business_id?: string
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          notes?: string | null
          order_id?: string | null
          service_id?: string | null
          starts_at?: string
          status?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_business_id_client_id_fkey"
            columns: ["business_id", "client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "appointments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_business_id_order_id_fkey"
            columns: ["business_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "appointments_business_id_service_id_fkey"
            columns: ["business_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "appointments_business_id_vehicle_id_fkey"
            columns: ["business_id", "vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          business_id: string
          created_at: string
          entity_id: string | null
          entity_table: string
          id: number
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          business_id: string
          created_at?: string
          entity_id?: string | null
          entity_table: string
          id?: never
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          business_id?: string
          created_at?: string
          entity_id?: string | null
          entity_table?: string
          id?: never
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_memberships: {
        Row: {
          business_id: string
          created_at: string
          id: string
          invited_by: string | null
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          role: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_memberships_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_memberships_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_settings: {
        Row: {
          business_id: string
          consultation_enabled: boolean
          currency: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          consultation_enabled?: boolean
          currency?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          consultation_enabled?: boolean
          currency?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          id: string
          logo_url: string | null
          name: string
          opening_hours: NonNullable<Json>
          phone: string | null
          social_networks: NonNullable<Json>
          status: string
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name: string
          opening_hours?: NonNullable<Json>
          phone?: string | null
          social_networks?: NonNullable<Json>
          status?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          opening_hours?: NonNullable<Json>
          phone?: string | null
          social_networks?: NonNullable<Json>
          status?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      cash_movements: {
        Row: {
          amount: number
          business_id: string
          cash_register_id: string
          concept: string
          created_at: string
          created_by: string | null
          id: string
          movement_type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          cash_register_id: string
          concept: string
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type: string
        }
        Update: {
          amount?: number
          business_id?: string
          cash_register_id?: string
          concept?: string
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_movements_business_id_cash_register_id_fkey"
            columns: ["business_id", "cash_register_id"]
            isOneToOne: false
            referencedRelation: "cash_registers"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "cash_movements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_registers: {
        Row: {
          business_id: string
          closed_at: string | null
          closed_by: string | null
          closing_amount: number | null
          difference: number | null
          expected_amount: number | null
          id: string
          notes: string | null
          opened_at: string
          opened_by: string
          opening_amount: number
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          closed_at?: string | null
          closed_by?: string | null
          closing_amount?: number | null
          difference?: number | null
          expected_amount?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by: string
          opening_amount?: number
          status?: string
        }
        Update: {
          business_id?: string
          closed_at?: string | null
          closed_by?: string | null
          closing_amount?: number | null
          difference?: number | null
          expected_amount?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string
          opening_amount?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_registers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          business_id: string
          created_at: string
          created_by: string | null
          email: string | null
          full_name: string
          id: string
          notes: string | null
          phone: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name: string
          id?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          current_stock: number
          id: string
          minimum_stock: number
          name: string
          sku: string | null
          unit: string
          unit_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          current_stock?: number
          id?: string
          minimum_stock?: number
          name: string
          sku?: string | null
          unit: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          current_stock?: number
          id?: string
          minimum_stock?: number
          name?: string
          sku?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          business_id: string
          created_at: string
          created_by: string | null
          id: string
          inventory_item_id: string
          movement_type: string
          note: string | null
          order_id: string | null
          quantity: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id: string
          movement_type: string
          note?: string | null
          order_id?: string | null
          quantity: number
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string
          movement_type?: string
          note?: string | null
          order_id?: string | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_business_id_inventory_item_id_fkey"
            columns: ["business_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "inventory_movements_business_id_order_id_fkey"
            columns: ["business_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      order_items: {
        Row: {
          business_id: string
          created_at: string
          id: string
          line_total: number
          order_id: string
          quantity: number
          recipe_snapshot: NonNullable<Json>
          service_id: string | null
          service_name: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          line_total: number
          order_id: string
          quantity?: number
          recipe_snapshot?: NonNullable<Json>
          service_id?: string | null
          service_name: string
          unit_price: number
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          line_total?: number
          order_id?: string
          quantity?: number
          recipe_snapshot?: NonNullable<Json>
          service_id?: string | null
          service_name?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_business_id_order_id_fkey"
            columns: ["business_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "order_items_business_id_service_id_fkey"
            columns: ["business_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          business_id: string
          changed_by: string | null
          created_at: string
          id: string
          new_status: string
          note: string | null
          old_status: string | null
          order_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_status: string
          note?: string | null
          old_status?: string | null
          order_id: string
        }
        Update: {
          business_id?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_status?: string
          note?: string | null
          old_status?: string | null
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_business_id_order_id_fkey"
            columns: ["business_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      orders: {
        Row: {
          assigned_to: string | null
          business_id: string
          client_id: string
          consultation_code: string
          created_at: string
          created_by: string | null
          discount: number
          id: string
          inventory_consumed_at: string | null
          notes: string | null
          order_number: number
          status: string
          subtotal: number
          total: number
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          business_id: string
          client_id: string
          consultation_code?: string
          created_at?: string
          created_by?: string | null
          discount?: number
          id?: string
          inventory_consumed_at?: string | null
          notes?: string | null
          order_number?: number
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          assigned_to?: string | null
          business_id?: string
          client_id?: string
          consultation_code?: string
          created_at?: string
          created_by?: string | null
          discount?: number
          id?: string
          inventory_consumed_at?: string | null
          notes?: string | null
          order_number?: number
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_business_id_client_id_fkey"
            columns: ["business_id", "client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_business_id_vehicle_id_fkey"
            columns: ["business_id", "vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          business_id: string
          cash_register_id: string | null
          created_at: string
          id: string
          method: string
          order_id: string
          paid_at: string
          received_by: string | null
          reference: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          cash_register_id?: string | null
          created_at?: string
          id?: string
          method: string
          order_id: string
          paid_at?: string
          received_by?: string | null
          reference?: string | null
          status?: string
        }
        Update: {
          amount?: number
          business_id?: string
          cash_register_id?: string | null
          created_at?: string
          id?: string
          method?: string
          order_id?: string
          paid_at?: string
          received_by?: string | null
          reference?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_business_id_cash_register_id_fkey"
            columns: ["business_id", "cash_register_id"]
            isOneToOne: false
            referencedRelation: "cash_registers"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_business_id_order_id_fkey"
            columns: ["business_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      service_categories: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      service_recipes: {
        Row: {
          business_id: string
          created_at: string
          id: string
          inventory_item_id: string
          quantity: number
          service_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          inventory_item_id: string
          quantity: number
          service_id: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          inventory_item_id?: string
          quantity?: number
          service_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_recipes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_recipes_business_id_inventory_item_id_fkey"
            columns: ["business_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "service_recipes_business_id_service_id_fkey"
            columns: ["business_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          base_price: number
          business_id: string
          category_id: string | null
          created_at: string
          description: string | null
          estimated_minutes: number | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          base_price?: number
          business_id: string
          category_id?: string | null
          created_at?: string
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          base_price?: number
          business_id?: string
          category_id?: string | null
          created_at?: string
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_business_id_category_id_fkey"
            columns: ["business_id", "category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          business_id: string
          client_id: string
          color: string | null
          created_at: string
          id: string
          make: string | null
          model: string | null
          notes: string | null
          plate: string
          plate_normalized: string | null
          updated_at: string
          vehicle_type: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          client_id: string
          color?: string | null
          created_at?: string
          id?: string
          make?: string | null
          model?: string | null
          notes?: string | null
          plate: string
          plate_normalized?: never
          updated_at?: string
          vehicle_type?: string
          year?: number | null
        }
        Update: {
          business_id?: string
          client_id?: string
          color?: string | null
          created_at?: string
          id?: string
          make?: string | null
          model?: string | null
          notes?: string | null
          plate?: string
          plate_normalized?: never
          updated_at?: string
          vehicle_type?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_business_id_client_id_fkey"
            columns: ["business_id", "client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "vehicles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_order_inventory: {
        Args: { target_order_id: string }
        Returns: undefined
      }
      create_business_for_current_user: {
        Args: {
          business_email?: string
          business_name: string
          business_phone?: string
          business_whatsapp?: string
        }
        Returns: {
          created_business_id: string
          created_business_name: string
          created_membership_id: string
        }[]
      }
      create_business_for_verified_user: {
        Args: {
          business_email?: string
          business_name: string
          business_phone?: string
          business_whatsapp?: string
          target_user_id: string
        }
        Returns: {
          created_business_id: string
          created_business_name: string
          created_membership_id: string
        }[]
      }
      create_order_with_items: {
        Args: { p_assigned_to?: string; p_business_id: string; p_client_id: string; p_discount?: number; p_items: Json; p_notes?: string; p_vehicle_id: string }
        Returns: { consultation_code: string; order_id: string; order_number: number }[]
      }
      create_client_with_vehicles: {
        Args: { p_business_id: string; p_full_name: string; p_phone?: string; p_whatsapp?: string; p_notes?: string; p_vehicles?: Json }
        Returns: Json
      }
      search_clients_page: {
        Args: { p_business_id: string; p_query?: string; p_page_size?: number; p_page?: number }
        Returns: { items: Json; total_count: number }[]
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
