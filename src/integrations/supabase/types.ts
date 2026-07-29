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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audit_events: {
        Row: {
          action: string
          actor: string | null
          actor_label: string | null
          created_at: string
          details: Json | null
          id: string
          organization_id: string
          target: string | null
        }
        Insert: {
          action: string
          actor?: string | null
          actor_label?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          organization_id: string
          target?: string | null
        }
        Update: {
          action?: string
          actor?: string | null
          actor_label?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          organization_id?: string
          target?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_requests: {
        Row: {
          company: string
          created_at: string
          id: string
          message: string | null
          name: string | null
          source: string | null
          team_size: string
          user_agent: string | null
          work_email: string
        }
        Insert: {
          company: string
          created_at?: string
          id?: string
          message?: string | null
          name?: string | null
          source?: string | null
          team_size: string
          user_agent?: string | null
          work_email: string
        }
        Update: {
          company?: string
          created_at?: string
          id?: string
          message?: string | null
          name?: string | null
          source?: string | null
          team_size?: string
          user_agent?: string | null
          work_email?: string
        }
        Relationships: []
      }
      email_verification_codes: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          user_id: string
        }
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      exceptions_v2: {
        Row: {
          ai_suggestion: Json | null
          assigned_to: string | null
          category: Database["public"]["Enums"]["exception_category"]
          created_at: string
          id: string
          match_id: string | null
          organization_id: string
          reason: string | null
          status: string
          transaction_id: string | null
          updated_at: string
        }
        Insert: {
          ai_suggestion?: Json | null
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["exception_category"]
          created_at?: string
          id?: string
          match_id?: string | null
          organization_id: string
          reason?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          ai_suggestion?: Json | null
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["exception_category"]
          created_at?: string
          id?: string
          match_id?: string | null
          organization_id?: string
          reason?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exceptions_v2_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exceptions_v2_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      match_actions: {
        Row: {
          action: string
          actor: string | null
          comment: string | null
          created_at: string
          id: string
          match_id: string
          organization_id: string
        }
        Insert: {
          action: string
          actor?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          match_id: string
          organization_id: string
        }
        Update: {
          action?: string
          actor?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          match_id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_actions_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_logs: {
        Row: {
          created_at: string
          explanation: string | null
          id: string
          match_id: string | null
          organization_id: string
          signals: Json | null
        }
        Insert: {
          created_at?: string
          explanation?: string | null
          id?: string
          match_id?: string | null
          organization_id: string
          signals?: Json | null
        }
        Update: {
          created_at?: string
          explanation?: string | null
          id?: string
          match_id?: string | null
          organization_id?: string
          signals?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "match_logs_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          confidence_score: number
          created_at: string
          id: string
          match_type: Database["public"]["Enums"]["match_type"]
          organization_id: string
          rule_id: string | null
          status: Database["public"]["Enums"]["match_status"]
          transaction_ids: string[]
        }
        Insert: {
          confidence_score?: number
          created_at?: string
          id?: string
          match_type: Database["public"]["Enums"]["match_type"]
          organization_id: string
          rule_id?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          transaction_ids: string[]
        }
        Update: {
          confidence_score?: number
          created_at?: string
          id?: string
          match_type?: Database["public"]["Enums"]["match_type"]
          organization_id?: string
          rule_id?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          transaction_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "matches_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "rules"
            referencedColumns: ["id"]
          },
        ]
      }
      org_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          token: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          role?: Database["public"]["Enums"]["app_role"]
          token: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_kyc_submissions: {
        Row: {
          business_email_domain: string
          business_type: string
          country: string
          created_at: string
          description: string | null
          id: string
          legal_name: string
          organization_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["kyc_status"]
          submitted_by: string | null
          tax_id: string | null
        }
        Insert: {
          business_email_domain: string
          business_type: string
          country: string
          created_at?: string
          description?: string | null
          id?: string
          legal_name: string
          organization_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["kyc_status"]
          submitted_by?: string | null
          tax_id?: string | null
        }
        Update: {
          business_email_domain?: string
          business_type?: string
          country?: string
          created_at?: string
          description?: string | null
          id?: string
          legal_name?: string
          organization_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["kyc_status"]
          submitted_by?: string | null
          tax_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_kyc_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_metadata: {
        Row: {
          approval_hierarchy: string | null
          close_period_end: string | null
          default_currency: string | null
          default_entity: string | null
          organization_id: string
          parent_entity: string | null
          recon_owner: string | null
          tax_id: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          approval_hierarchy?: string | null
          close_period_end?: string | null
          default_currency?: string | null
          default_entity?: string | null
          organization_id: string
          parent_entity?: string | null
          recon_owner?: string | null
          tax_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approval_hierarchy?: string | null
          close_period_end?: string | null
          default_currency?: string | null
          default_entity?: string | null
          organization_id?: string
          parent_entity?: string | null
          recon_owner?: string | null
          tax_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      organization_members: {
        Row: {
          id: string
          invited_by: string | null
          joined_at: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          organization_id: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kyc_status: Database["public"]["Enums"]["kyc_status"]
          kyc_submitted_at: string | null
          kyc_verified_at: string | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          kyc_submitted_at?: string | null
          kyc_verified_at?: string | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          kyc_submitted_at?: string | null
          kyc_verified_at?: string | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          id: string
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["platform_role"]
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active_organization_id: string | null
          avatar_url: string | null
          created_at: string
          email: string | null
          email_verified_for_kyc: boolean
          full_name: string | null
          id: string
          is_demo: boolean
          updated_at: string
        }
        Insert: {
          active_organization_id?: string | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          email_verified_for_kyc?: boolean
          full_name?: string | null
          id: string
          is_demo?: boolean
          updated_at?: string
        }
        Update: {
          active_organization_id?: string | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          email_verified_for_kyc?: boolean
          full_name?: string | null
          id?: string
          is_demo?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_active_organization_id_fkey"
            columns: ["active_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      recon_datasets: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          organization_id: string
          payload: Json
          recon_key: string
          side: string
          staged_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id: string
          payload: Json
          recon_key: string
          side: string
          staged_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id?: string
          payload?: Json
          recon_key?: string
          side?: string
          staged_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recon_datasets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      recon_exception_state: {
        Row: {
          analyses: Json
          audit: Json
          category_overrides: Json
          items: Json
          organization_id: string
          updated_at: string
        }
        Insert: {
          analyses?: Json
          audit?: Json
          category_overrides?: Json
          items?: Json
          organization_id: string
          updated_at?: string
        }
        Update: {
          analyses?: Json
          audit?: Json
          category_overrides?: Json
          items?: Json
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recon_exception_state_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      recon_results: {
        Row: {
          carried: Json | null
          created_at: string
          created_by: string | null
          has_results: boolean
          id: string
          matches: Json
          organization_id: string
          recon_key: string
          stats: Json | null
          unmatched_a: Json
          unmatched_b: Json
          updated_at: string
        }
        Insert: {
          carried?: Json | null
          created_at?: string
          created_by?: string | null
          has_results?: boolean
          id?: string
          matches?: Json
          organization_id: string
          recon_key: string
          stats?: Json | null
          unmatched_a?: Json
          unmatched_b?: Json
          updated_at?: string
        }
        Update: {
          carried?: Json | null
          created_at?: string
          created_by?: string | null
          has_results?: boolean
          id?: string
          matches?: Json
          organization_id?: string
          recon_key?: string
          stats?: Json | null
          unmatched_a?: Json
          unmatched_b?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recon_results_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reconciliation_runs: {
        Row: {
          avg_confidence: number
          dataset_a_id: string | null
          dataset_b_id: string | null
          exact: number
          fuzzy: number
          id: string
          match_count: number
          mm: number
          organization_id: string
          ran_at: string
          run_by: string | null
          suggested: number
          unmatched: number
        }
        Insert: {
          avg_confidence?: number
          dataset_a_id?: string | null
          dataset_b_id?: string | null
          exact?: number
          fuzzy?: number
          id?: string
          match_count?: number
          mm?: number
          organization_id: string
          ran_at?: string
          run_by?: string | null
          suggested?: number
          unmatched?: number
        }
        Update: {
          avg_confidence?: number
          dataset_a_id?: string | null
          dataset_b_id?: string | null
          exact?: number
          fuzzy?: number
          id?: string
          match_count?: number
          mm?: number
          organization_id?: string
          ran_at?: string
          run_by?: string | null
          suggested?: number
          unmatched?: number
        }
        Relationships: [
          {
            foreignKeyName: "reconciliation_runs_dataset_a_id_fkey"
            columns: ["dataset_a_id"]
            isOneToOne: false
            referencedRelation: "uploaded_dataset_summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconciliation_runs_dataset_b_id_fkey"
            columns: ["dataset_b_id"]
            isOneToOne: false
            referencedRelation: "uploaded_dataset_summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconciliation_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reconciliations: {
        Row: {
          approval_hierarchy: string | null
          created_at: string
          created_by: string | null
          currency: string
          display_id: string
          entity: string
          exceptions: number
          hours_to_sla: number
          id: string
          last_run: string
          matched: number
          name: string
          organization_id: string
          owner: string
          parent_entity: string | null
          period: string
          sla_hours: number
          status: string
          tax_id: string | null
          total: number
          type: string
          updated_at: string
          value: number
        }
        Insert: {
          approval_hierarchy?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          display_id: string
          entity: string
          exceptions?: number
          hours_to_sla?: number
          id?: string
          last_run?: string
          matched?: number
          name: string
          organization_id: string
          owner: string
          parent_entity?: string | null
          period: string
          sla_hours?: number
          status?: string
          tax_id?: string | null
          total?: number
          type: string
          updated_at?: string
          value?: number
        }
        Update: {
          approval_hierarchy?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          display_id?: string
          entity?: string
          exceptions?: number
          hours_to_sla?: number
          id?: string
          last_run?: string
          matched?: number
          name?: string
          organization_id?: string
          owner?: string
          parent_entity?: string | null
          period?: string
          sla_hours?: number
          status?: string
          tax_id?: string | null
          total?: number
          type?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      rule_logs: {
        Row: {
          actor: string | null
          changes: Json | null
          created_at: string
          id: string
          organization_id: string
          rule_id: string | null
        }
        Insert: {
          actor?: string | null
          changes?: Json | null
          created_at?: string
          id?: string
          organization_id: string
          rule_id?: string | null
        }
        Update: {
          actor?: string | null
          changes?: Json | null
          created_at?: string
          id?: string
          organization_id?: string
          rule_id?: string | null
        }
        Relationships: []
      }
      rule_telemetry: {
        Row: {
          accepts: number
          id: string
          last_used_at: string | null
          organization_id: string
          overrides: number
          rejects: number
          rule_id: string
          sum_confidence: number
          uses: number
        }
        Insert: {
          accepts?: number
          id?: string
          last_used_at?: string | null
          organization_id: string
          overrides?: number
          rejects?: number
          rule_id: string
          sum_confidence?: number
          uses?: number
        }
        Update: {
          accepts?: number
          id?: string
          last_used_at?: string | null
          organization_id?: string
          overrides?: number
          rejects?: number
          rule_id?: string
          sum_confidence?: number
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "rule_telemetry_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "rules"
            referencedColumns: ["id"]
          },
        ]
      }
      rules: {
        Row: {
          active: boolean
          approved_by: string | null
          conditions: Json
          created_at: string
          created_by: string | null
          id: string
          name: string
          organization_id: string
          priority: number
          scope: Json
          type: Database["public"]["Enums"]["rule_type"]
          updated_at: string
          version: number
        }
        Insert: {
          active?: boolean
          approved_by?: string | null
          conditions?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organization_id: string
          priority?: number
          scope?: Json
          type: Database["public"]["Enums"]["rule_type"]
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          approved_by?: string | null
          conditions?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organization_id?: string
          priority?: number
          scope?: Json
          type?: Database["public"]["Enums"]["rule_type"]
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      tenant_exceptions: {
        Row: {
          amount: number | null
          assignee: string | null
          category: string | null
          created_at: string
          details: Json | null
          id: string
          organization_id: string
          severity: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          amount?: number | null
          assignee?: string | null
          category?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          organization_id: string
          severity?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number | null
          assignee?: string | null
          category?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          organization_id?: string
          severity?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_exceptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number | null
          created_at: string
          currency: string | null
          dedupe_hash: string
          description: string | null
          entity: string | null
          id: string
          normalized_data: Json | null
          normalized_ref: string | null
          organization_id: string
          party: string | null
          raw_data: Json | null
          reference: string | null
          side: Database["public"]["Enums"]["recon_side"]
          status: Database["public"]["Enums"]["txn_status"]
          txn_date: string | null
          upload_version_id: string | null
        }
        Insert: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          dedupe_hash: string
          description?: string | null
          entity?: string | null
          id?: string
          normalized_data?: Json | null
          normalized_ref?: string | null
          organization_id: string
          party?: string | null
          raw_data?: Json | null
          reference?: string | null
          side: Database["public"]["Enums"]["recon_side"]
          status?: Database["public"]["Enums"]["txn_status"]
          txn_date?: string | null
          upload_version_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          dedupe_hash?: string
          description?: string | null
          entity?: string | null
          id?: string
          normalized_data?: Json | null
          normalized_ref?: string | null
          organization_id?: string
          party?: string | null
          raw_data?: Json | null
          reference?: string | null
          side?: Database["public"]["Enums"]["recon_side"]
          status?: Database["public"]["Enums"]["txn_status"]
          txn_date?: string | null
          upload_version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_upload_version_id_fkey"
            columns: ["upload_version_id"]
            isOneToOne: false
            referencedRelation: "upload_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      upload_versions: {
        Row: {
          created_at: string
          id: string
          mapping: Json | null
          organization_id: string
          row_count: number
          sheet_name: string | null
          side: Database["public"]["Enums"]["recon_side"]
          source_file: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          mapping?: Json | null
          organization_id: string
          row_count?: number
          sheet_name?: string | null
          side: Database["public"]["Enums"]["recon_side"]
          source_file: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mapping?: Json | null
          organization_id?: string
          row_count?: number
          sheet_name?: string | null
          side?: Database["public"]["Enums"]["recon_side"]
          source_file?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      uploaded_dataset_summaries: {
        Row: {
          created_at: string
          created_by: string | null
          currencies: string[] | null
          id: string
          mapping: Json | null
          max_date: string | null
          min_date: string | null
          name: string | null
          organization_id: string
          row_count: number
          sheet_name: string | null
          side: string
          source_file: string | null
          sum_amount: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          currencies?: string[] | null
          id?: string
          mapping?: Json | null
          max_date?: string | null
          min_date?: string | null
          name?: string | null
          organization_id: string
          row_count?: number
          sheet_name?: string | null
          side: string
          source_file?: string | null
          sum_amount?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currencies?: string[] | null
          id?: string
          mapping?: Json | null
          max_date?: string | null
          min_date?: string | null
          name?: string | null
          organization_id?: string
          row_count?: number
          sheet_name?: string | null
          side?: string
          source_file?: string | null
          sum_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "uploaded_dataset_summaries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_ui_prefs: {
        Row: {
          prefs: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          prefs?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          prefs?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      current_org_id: { Args: never; Returns: string }
      has_org_role: {
        Args: { _org: string; _role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      has_org_role_at_least: {
        Args: { _min: Database["public"]["Enums"]["app_role"]; _org: string }
        Returns: boolean
      }
      is_kyc_verified: { Args: { _org: string }; Returns: boolean }
      is_org_member: { Args: { _org: string }; Returns: boolean }
      is_super_admin: { Args: { _uid: string }; Returns: boolean }
    }
    Enums: {
      app_role: "owner" | "admin" | "member" | "viewer"
      exception_category:
        | "timing_difference"
        | "permanent_difference"
        | "acceptable_variance"
        | "investigation_required"
      kyc_status: "unsubmitted" | "pending" | "verified" | "rejected"
      match_status: "auto" | "review" | "accepted" | "rejected"
      match_type: "one_to_one" | "one_to_many" | "many_to_one" | "many_to_many"
      platform_role: "super_admin"
      recon_side: "A" | "B"
      rule_type:
        | "exact_match"
        | "transformation_match"
        | "tolerance_match"
        | "aggregation_match"
      txn_status: "open" | "matched" | "exception"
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
      app_role: ["owner", "admin", "member", "viewer"],
      exception_category: [
        "timing_difference",
        "permanent_difference",
        "acceptable_variance",
        "investigation_required",
      ],
      kyc_status: ["unsubmitted", "pending", "verified", "rejected"],
      match_status: ["auto", "review", "accepted", "rejected"],
      match_type: ["one_to_one", "one_to_many", "many_to_one", "many_to_many"],
      platform_role: ["super_admin"],
      recon_side: ["A", "B"],
      rule_type: [
        "exact_match",
        "transformation_match",
        "tolerance_match",
        "aggregation_match",
      ],
      txn_status: ["open", "matched", "exception"],
    },
  },
} as const
