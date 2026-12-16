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
      appointment_events: {
        Row: {
          actor_user_id: string
          appointment_id: string
          id: string
          next_state: string
          occurred_at: string
          previous_state: string
          reason: string | null
          request_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          appointment_id: string
          id?: string
          next_state: string
          occurred_at?: string
          previous_state: string
          reason?: string | null
          request_id: string
          tenant_id: string
        }
        Update: {
          actor_user_id?: string
          appointment_id?: string
          id?: string
          next_state?: string
          occurred_at?: string
          previous_state?: string
          reason?: string | null
          request_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_events_tenant_id_actor_user_id_fkey"
            columns: ["tenant_id", "actor_user_id"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "appointment_events_tenant_id_appointment_id_fkey"
            columns: ["tenant_id", "appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      appointment_items: {
        Row: {
          appointment_id: string
          duration_minutes: number
          price_cents: number
          service_id: string
          service_name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          duration_minutes: number
          price_cents: number
          service_id: string
          service_name: string
          tenant_id: string
        }
        Update: {
          appointment_id?: string
          duration_minutes?: number
          price_cents?: number
          service_id?: string
          service_name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_items_tenant_id_appointment_id_fkey"
            columns: ["tenant_id", "appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "appointment_items_tenant_id_service_id_fkey"
            columns: ["tenant_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      appointments: {
        Row: {
          created_at: string
          customer_id: string
          ends_at: string
          id: string
          operation_status: string
          price_cents: number
          request_id: string
          service_id: string
          service_name: string
          starts_at: string
          status: string
          tenant_id: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          ends_at: string
          id?: string
          operation_status?: string
          price_cents: number
          request_id: string
          service_id: string
          service_name: string
          starts_at: string
          status?: string
          tenant_id: string
          vehicle_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          ends_at?: string
          id?: string
          operation_status?: string
          price_cents?: number
          request_id?: string
          service_id?: string
          service_name?: string
          starts_at?: string
          status?: string
          tenant_id?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_tenant_id_customer_id_vehicle_id_fkey"
            columns: ["tenant_id", "customer_id", "vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["tenant_id", "customer_id", "id"]
          },
          {
            foreignKeyName: "appointments_tenant_id_service_id_fkey"
            columns: ["tenant_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      business_hours: {
        Row: {
          closes_minute: number
          opens_minute: number
          tenant_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          closes_minute: number
          opens_minute: number
          tenant_id: string
          weekday: number
        }
        Update: {
          closes_minute?: number
          opens_minute?: number
          tenant_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_hours_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      connect_profiles: {
        Row: {
          address: string | null
          bio: string
          show_hours: boolean
          show_services: boolean
          tenant_id: string
          theme: string
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          bio?: string
          show_hours?: boolean
          show_services?: boolean
          tenant_id: string
          theme?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          bio?: string
          show_hours?: boolean
          show_services?: boolean
          tenant_id?: string
          theme?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "connect_profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      connect_publications: {
        Row: {
          address: string | null
          bio: string
          name: string
          published_at: string
          show_hours: boolean
          show_services: boolean
          slug: string
          tenant_id: string
          theme: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          bio: string
          name: string
          published_at?: string
          show_hours: boolean
          show_services: boolean
          slug: string
          tenant_id: string
          theme: string
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          bio?: string
          name?: string
          published_at?: string
          show_hours?: boolean
          show_services?: boolean
          slug?: string
          tenant_id?: string
          theme?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "connect_publications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          id: string
          name: string
          phone: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          phone?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          phone?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_manual_entries: {
        Row: {
          actor_user_id: string
          amount_cents: number
          category: string
          created_at: string
          description: string
          direction: string
          entry_day: string
          id: string
          request_id: string
          reversal_of: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          amount_cents: number
          category: string
          created_at?: string
          description: string
          direction: string
          entry_day: string
          id?: string
          request_id: string
          reversal_of?: string | null
          tenant_id: string
        }
        Update: {
          actor_user_id?: string
          amount_cents?: number
          category?: string
          created_at?: string
          description?: string
          direction?: string
          entry_day?: string
          id?: string
          request_id?: string
          reversal_of?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_manual_entries_tenant_id_actor_user_id_fkey"
            columns: ["tenant_id", "actor_user_id"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "finance_manual_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_manual_entries_tenant_id_reversal_of_fkey"
            columns: ["tenant_id", "reversal_of"]
            isOneToOne: true
            referencedRelation: "finance_manual_entries"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      manual_payment_entries: {
        Row: {
          actor_user_id: string
          amount_cents: number
          id: string
          kind: string
          method: string
          occurred_at: string
          reason: string | null
          request_id: string
          reversal_of: string | null
          sale_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          amount_cents: number
          id?: string
          kind: string
          method: string
          occurred_at?: string
          reason?: string | null
          request_id: string
          reversal_of?: string | null
          sale_id: string
          tenant_id: string
        }
        Update: {
          actor_user_id?: string
          amount_cents?: number
          id?: string
          kind?: string
          method?: string
          occurred_at?: string
          reason?: string | null
          request_id?: string
          reversal_of?: string | null
          sale_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_payment_entries_tenant_id_actor_user_id_fkey"
            columns: ["tenant_id", "actor_user_id"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "manual_payment_entries_tenant_id_sale_id_fkey"
            columns: ["tenant_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "manual_payment_entries_tenant_id_sale_id_reversal_of_fkey"
            columns: ["tenant_id", "sale_id", "reversal_of"]
            isOneToOne: false
            referencedRelation: "manual_payment_entries"
            referencedColumns: ["tenant_id", "sale_id", "id"]
          },
        ]
      }
      sale_items: {
        Row: {
          name: string
          quantity: number
          sale_id: string
          service_id: string
          tenant_id: string
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          name: string
          quantity: number
          sale_id: string
          service_id: string
          tenant_id: string
          unit_price_cents: number
        }
        Update: {
          name?: string
          quantity?: number
          sale_id?: string
          service_id?: string
          tenant_id?: string
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_tenant_id_sale_id_fkey"
            columns: ["tenant_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "sale_items_tenant_id_service_id_fkey"
            columns: ["tenant_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      sales: {
        Row: {
          created_at: string
          created_by: string
          currency: string
          id: string
          request_id: string
          status: string
          tenant_id: string
          total_cents: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
          work_order_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          currency?: string
          id?: string
          request_id: string
          status?: string
          tenant_id: string
          total_cents: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          work_order_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          currency?: string
          id?: string
          request_id?: string
          status?: string
          tenant_id?: string
          total_cents?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_tenant_id_created_by_fkey"
            columns: ["tenant_id", "created_by"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "sales_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_tenant_id_voided_by_fkey"
            columns: ["tenant_id", "voided_by"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "sales_tenant_id_work_order_id_fkey"
            columns: ["tenant_id", "work_order_id"]
            isOneToOne: true
            referencedRelation: "work_orders"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          attendance_mode: string
          created_at: string
          duration_minutes: number
          id: string
          name: string
          price_cents: number
          return_days: number | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          attendance_mode?: string
          created_at?: string
          duration_minutes: number
          id?: string
          name: string
          price_cents: number
          return_days?: number | null
          tenant_id: string
        }
        Update: {
          active?: boolean
          attendance_mode?: string
          created_at?: string
          duration_minutes?: number
          id?: string
          name?: string
          price_cents?: number
          return_days?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_items: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          id: string
          minimum_qty: number
          name: string
          purpose: string
          request_id: string
          sale_price_cents: number | null
          tenant_id: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          id?: string
          minimum_qty: number
          name: string
          purpose: string
          request_id: string
          sale_price_cents?: number | null
          tenant_id: string
          unit: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          id?: string
          minimum_qty?: number
          name?: string
          purpose?: string
          request_id?: string
          sale_price_cents?: number | null
          tenant_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_items_tenant_id_created_by_fkey"
            columns: ["tenant_id", "created_by"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "stock_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          actor_user_id: string
          created_at: string
          delta_qty: number
          id: string
          item_id: string
          reason: string
          request_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          created_at?: string
          delta_qty: number
          id?: string
          item_id: string
          reason: string
          request_id: string
          tenant_id: string
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          delta_qty?: number
          id?: string
          item_id?: string
          reason?: string
          request_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_tenant_id_actor_user_id_fkey"
            columns: ["tenant_id", "actor_user_id"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "stock_movements_tenant_id_item_id_fkey"
            columns: ["tenant_id", "item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      tenant_memberships: {
        Row: {
          can_receive_payments: boolean
          created_at: string
          role: string
          status: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_receive_payments?: boolean
          created_at?: string
          role: string
          status?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          can_receive_payments?: boolean
          created_at?: string
          role?: string
          status?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_onboarding: {
        Row: {
          completed_steps: string[]
          tenant_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          completed_steps?: string[]
          tenant_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          completed_steps?: string[]
          tenant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tenant_onboarding_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_operation_settings: {
        Row: {
          attendance_mode: string
          simultaneous_capacity: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_mode?: string
          simultaneous_capacity: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attendance_mode?: string
          simultaneous_capacity?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_operation_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          status: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          status?: string
          timezone?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          status?: string
          timezone?: string
        }
        Relationships: []
      }
      tracking_links: {
        Row: {
          appointment_id: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          revoked_at: string | null
          tenant_id: string
          token_hash: string
          work_order_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          tenant_id: string
          token_hash: string
          work_order_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          tenant_id?: string
          token_hash?: string
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tracking_links_tenant_id_appointment_id_fkey"
            columns: ["tenant_id", "appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "tracking_links_tenant_id_created_by_fkey"
            columns: ["tenant_id", "created_by"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "tracking_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tracking_links_tenant_id_work_order_id_fkey"
            columns: ["tenant_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      vehicles: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          model: string
          plate: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          model: string
          plate: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          model?: string
          plate?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_tenant_id_customer_id_fkey"
            columns: ["tenant_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      work_order_events: {
        Row: {
          actor_user_id: string
          id: string
          next_state: string
          occurred_at: string
          previous_state: string | null
          reason: string | null
          request_id: string
          tenant_id: string
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          id?: string
          next_state: string
          occurred_at?: string
          previous_state?: string | null
          reason?: string | null
          request_id: string
          tenant_id: string
          work_order_id: string
        }
        Update: {
          actor_user_id?: string
          id?: string
          next_state?: string
          occurred_at?: string
          previous_state?: string | null
          reason?: string | null
          request_id?: string
          tenant_id?: string
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_events_tenant_id_actor_user_id_fkey"
            columns: ["tenant_id", "actor_user_id"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "work_order_events_tenant_id_work_order_id_fkey"
            columns: ["tenant_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      work_order_items: {
        Row: {
          duration_minutes: number
          price_cents: number
          quantity: number
          service_id: string
          service_name: string
          tenant_id: string
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          duration_minutes: number
          price_cents: number
          quantity?: number
          service_id: string
          service_name: string
          tenant_id: string
          work_order_id: string
        }
        Update: {
          duration_minutes?: number
          price_cents?: number
          quantity?: number
          service_id?: string
          service_name?: string
          tenant_id?: string
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_items_tenant_id_service_id_fkey"
            columns: ["tenant_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "work_order_items_tenant_id_work_order_id_fkey"
            columns: ["tenant_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      work_orders: {
        Row: {
          appointment_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          operation_status: string
          received_at: string | null
          request_id: string
          source: string
          tenant_id: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          operation_status: string
          received_at?: string | null
          request_id: string
          source: string
          tenant_id: string
          vehicle_id: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          operation_status?: string
          received_at?: string | null
          request_id?: string
          source?: string
          tenant_id?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_orders_tenant_id_appointment_id_fkey"
            columns: ["tenant_id", "appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "work_orders_tenant_id_created_by_fkey"
            columns: ["tenant_id", "created_by"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "work_orders_tenant_id_customer_id_vehicle_id_fkey"
            columns: ["tenant_id", "customer_id", "vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["tenant_id", "customer_id", "id"]
          },
          {
            foreignKeyName: "work_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_finance_entry: {
        Args: {
          p_amount_cents: number
          p_category: string
          p_day: string
          p_description: string
          p_direction: string
          p_request_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      attach_customer_vehicle: {
        Args: {
          p_customer_id: string
          p_model: string
          p_plate: string
          p_tenant_id: string
          p_user_id: string
          p_vehicle_id: string
        }
        Returns: string
      }
      bootstrap_merchant: {
        Args: {
          p_name: string
          p_slug: string
          p_timezone: string
          p_user_id: string
        }
        Returns: string
      }
      create_manual_appointment: {
        Args: {
          p_customer_id: string
          p_day: string
          p_request_id: string
          p_service_id: string
          p_start_minute: number
          p_tenant_id: string
          p_user_id: string
          p_vehicle_id: string
        }
        Returns: string
      }
      create_multi_service_appointment: {
        Args: {
          p_customer_id: string
          p_day: string
          p_request_id: string
          p_service_ids: string[]
          p_start_minute: number
          p_tenant_id: string
          p_user_id: string
          p_vehicle_id: string
        }
        Returns: string
      }
      create_service_sale: {
        Args: {
          p_request_id: string
          p_service_ids?: string[]
          p_tenant_id: string
          p_user_id: string
          p_work_order_id?: string
        }
        Returns: string
      }
      create_stock_item: {
        Args: {
          p_minimum_qty: number
          p_name: string
          p_purpose: string
          p_request_id: string
          p_sale_price_cents?: number
          p_tenant_id: string
          p_unit: string
          p_user_id: string
        }
        Returns: string
      }
      has_appointment_capacity: {
        Args: {
          p_capacity: number
          p_end: string
          p_start: string
          p_tenant_id: string
        }
        Returns: boolean
      }
      has_hybrid_booking_capacity: {
        Args: {
          p_capacity: number
          p_end: string
          p_start: string
          p_tenant_id: string
          p_vehicle_id: string
        }
        Returns: boolean
      }
      issue_tracking_link: {
        Args: {
          p_subject_id: string
          p_tenant_id: string
          p_token_hash: string
          p_user_id: string
        }
        Returns: Json
      }
      move_stock_item: {
        Args: {
          p_delta_qty: number
          p_item_id: string
          p_reason: string
          p_request_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      read_agenda_day: {
        Args: { p_day?: string; p_tenant_id: string; p_user_id: string }
        Returns: Json
      }
      read_available_slots: {
        Args: {
          p_day: string
          p_service_id: string
          p_tenant_id: string
          p_user_id: string
          p_vehicle_id: string
        }
        Returns: number[]
      }
      read_customer_profile: {
        Args: { p_customer_id: string; p_tenant_id: string; p_user_id: string }
        Returns: Json
      }
      read_finance_month: {
        Args: {
          p_month?: string
          p_offset?: number
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      read_multi_service_slots: {
        Args: {
          p_day: string
          p_service_ids: string[]
          p_tenant_id: string
          p_user_id: string
          p_vehicle_id: string
        }
        Returns: number[]
      }
      read_operation_queue: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: Json
      }
      read_published_connect: { Args: { p_slug: string }; Returns: Json }
      read_service_sale: {
        Args: {
          p_sale_id?: string
          p_tenant_id: string
          p_user_id: string
          p_work_order_id?: string
        }
        Returns: Json
      }
      read_stock_items: {
        Args: { p_offset?: number; p_tenant_id: string; p_user_id: string }
        Returns: Json
      }
      read_stock_movements: {
        Args: {
          p_item_id: string
          p_offset?: number
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      read_tracking_link: { Args: { p_token_hash: string }; Returns: Json }
      receive_walk_in: {
        Args: {
          p_customer_id: string
          p_request_id: string
          p_service_ids: string[]
          p_tenant_id: string
          p_user_id: string
          p_vehicle_id: string
        }
        Returns: string
      }
      record_manual_payment: {
        Args: {
          p_amount_cents: number
          p_method: string
          p_request_id: string
          p_sale_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      register_customer_vehicle: {
        Args: {
          p_customer_id: string
          p_model: string
          p_name: string
          p_phone: string
          p_plate: string
          p_tenant_id: string
          p_user_id: string
          p_vehicle_id: string
        }
        Returns: string
      }
      require_sale_access: {
        Args: { p_owner_only?: boolean; p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      reverse_finance_entry: {
        Args: {
          p_entry_id: string
          p_reason: string
          p_request_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      reverse_manual_payment: {
        Args: {
          p_payment_id: string
          p_reason: string
          p_request_id: string
          p_sale_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      revoke_tracking_link: {
        Args: { p_subject_id: string; p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      save_initial_connect: {
        Args: {
          p_address: string
          p_bio: string
          p_show_hours: boolean
          p_show_services: boolean
          p_tenant_id: string
          p_theme: string
          p_user_id: string
          p_whatsapp: string
        }
        Returns: boolean
      }
      save_initial_operation: {
        Args: {
          p_payload: Json
          p_step: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      search_customers: {
        Args: { p_query?: string; p_tenant_id: string; p_user_id: string }
        Returns: Json
      }
      set_attendance_mode: {
        Args: { p_mode: string; p_tenant_id: string; p_user_id: string }
        Returns: string
      }
      set_payment_permission: {
        Args: {
          p_allowed: boolean
          p_member_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      set_service_attendance_mode: {
        Args: {
          p_mode: string
          p_service_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      transition_appointment: {
        Args: {
          p_appointment_id: string
          p_expected: string
          p_next: string
          p_reason: string
          p_request_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      void_service_sale: {
        Args: {
          p_reason: string
          p_sale_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: boolean
      }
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
