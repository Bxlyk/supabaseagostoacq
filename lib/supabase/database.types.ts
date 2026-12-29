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
  api: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_mark_as_hired: {
        Args: {
          p_application_id: string
          p_bill_rate?: number
          p_fee_amount?: number
          p_hire_date: string
          p_note?: string
          p_pay_period?: string
          p_pay_rate?: number
          p_start_date?: string
        }
        Returns: string
      }
      admin_record_staff_invite: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      admin_set_account_active: {
        Args: { p_active: boolean; p_reason?: string; p_user_id: string }
        Returns: undefined
      }
      admin_set_placement_rates: {
        Args: {
          p_bill_rate?: number
          p_pay_period?: string
          p_pay_rate?: number
          p_placement_id: string
        }
        Returns: undefined
      }
      admin_set_placement_status: {
        Args: {
          p_note?: string
          p_placement_id: string
          p_status: string
          p_status_date?: string
        }
        Returns: undefined
      }
      admin_set_user_role: {
        Args: { p_role: string; p_user_id: string }
        Returns: undefined
      }
      assessment_questions: {
        Args: { p_assessment_id: string }
        Returns: {
          answer: Json
          choices: string[]
          kind: string
          points: number
          prompt: string
          question_id: string
          sort_order: number
        }[]
      }
      cron_send_reminders: {
        Args: { p_now?: string }
        Returns: {
          follow_ups: number
          interviews: number
        }[]
      }
      employer_cancel_job_order: {
        Args: { p_job_order_id: string; p_reason?: string }
        Returns: undefined
      }
      employer_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_placements: number
          candidates_waiting: number
          interviews_upcoming: number
          next_invoice_amount: number
          next_invoice_due: string
          next_invoice_id: string
          next_invoice_number: string
          open_roles: number
          openings_remaining: number
          overdue_count: number
          timesheets_to_approve: number
          unpaid_total: number
        }[]
      }
      employer_interviews: {
        Args: { p_from?: string }
        Returns: {
          candidate_code: string
          duration_minutes: number
          format: string
          interview_id: string
          job_order_id: string
          job_title: string
          location_or_link: string
          scheduled_at: string
          status: string
        }[]
      }
      employer_job_orders: {
        Args: Record<PropertyKey, never>
        Returns: {
          candidates_approved: number
          candidates_submitted: number
          candidates_waiting: number
          created_at: string
          hires: number
          interviews_upcoming: number
          job_order_id: string
          job_type: string
          location: string
          openings: number
          openings_filled: number
          pay_max: number
          pay_min: number
          pay_period: string
          start_date: string
          status: string
          status_changed_at: string
          title: string
          urgency: string
        }[]
      }
      employer_next_candidate: {
        Args: { p_job_order_id?: string }
        Returns: {
          candidate_code: string
          has_redacted_file: boolean
          job_order_id: string
          job_title: string
          match_percentage: number
          matching_skills: string[]
          qualification_tag: string
          recruiter_note: string
          redacted_resume_text: string
          remaining: number
          review_id: string
          skill_gaps: string[]
          submitted_at: string
        }[]
      }
      employer_placements: {
        Args: Record<PropertyKey, never>
        Returns: {
          candidate_code: string
          hire_date: string
          job_order_id: string
          job_title: string
          job_type: string
          placement_id: string
          start_date: string
          status: string
          status_date: string
        }[]
      }
      employer_redacted_resume_path: {
        Args: { p_review_id: string }
        Returns: string
      }
      employer_review_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          candidate_code: string
          decision: string
          job_order_id: string
          job_title: string
          match_percentage: number
          matching_skills: string[]
          qualification_tag: string
          recruiter_note: string
          redacted_resume_text: string
          review_id: string
          reviewed_at: string
          skill_gaps: string[]
          submitted_at: string
        }[]
      }
      employer_review_timesheet: {
        Args: { p_decision: string; p_note?: string; p_timesheet_id: string }
        Returns: undefined
      }
      employer_submit_review: {
        Args: { p_decision: string; p_note?: string; p_review_id: string }
        Returns: undefined
      }
      employer_timesheets: {
        Args: { p_status?: string }
        Returns: {
          approved_at: string
          candidate_code: string
          client_note: string
          hours: number
          invoice_id: string
          job_order_id: string
          job_title: string
          notes: string
          placement_id: string
          status: string
          submitted_at: string
          timesheet_id: string
          week_start: string
        }[]
      }
      ensure_my_search_plan: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      ensure_my_thread: { Args: Record<PropertyKey, never>; Returns: string }
      get_rewrite: {
        Args: { p_purchase_id: string }
        Returns: {
          purchase_id: string
          rationale: string
          rewrite_text: string
          status: string
        }[]
      }
      learning_catalog: {
        Args: { p_slug?: string }
        Returns: {
          id: string
          is_locked: boolean
          is_premium: boolean
          kind: string
          published_at: string
          slug: string
          sort_order: number
          summary: string
          tags: string[]
          title: string
        }[]
      }
      mark_notifications_read: { Args: { p_ids?: string[] }; Returns: number }
      mark_thread_read: { Args: { p_thread_id: string }; Returns: undefined }
      my_plan_usage: {
        Args: Record<PropertyKey, never>
        Returns: {
          monthly_limit: number
          plan: string
          remaining: number
          status: string
          tool: string
          used: number
        }[]
      }
      my_search_progress: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_applications: number
          applications: number
          contacts: number
          cover_letters: number
          has_target: boolean
          interviews_upcoming: number
          mock_interviews_completed: number
          offers: number
          outreach_sent: number
          primary_resume_score: number
          stage: string
        }[]
      }
      my_unread_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          awaiting_reply: number
          messages: number
          notifications: number
        }[]
      }
      save_assessment_responses: {
        Args: { p_assessment_id: string; p_responses: Json }
        Returns: undefined
      }
      seeker_apply_to_match: {
        Args: { p_match_id: string; p_note?: string }
        Returns: string
      }
      server_add_resume_share_comment: {
        Args: { p_author_name: string; p_body: string; p_token: string }
        Returns: string
      }
      server_assessment_open_answers: {
        Args: { p_assessment_id: string }
        Returns: {
          answer: string
          points: number
          prompt: string
          question_id: string
          rubric: string
        }[]
      }
      server_consume_ai_usage: {
        Args: { p_seeker_id: string; p_tool: string }
        Returns: {
          monthly_limit: number
          remaining: number
          used: number
        }[]
      }
      server_create_rewrite: {
        Args: {
          p_original_bullet: string
          p_rationale: string
          p_resume_id: string
          p_rewrite_text: string
          p_seeker_id: string
          p_target_title: string
        }
        Returns: {
          locked: boolean
          purchase_id: string
          rationale: string
          rewrite_text: string
          status: string
        }[]
      }
      server_mark_rewrite_paid: {
        Args: { p_payment_intent_id: string; p_purchase_id: string }
        Returns: string
      }
      server_mark_rewrite_refunded: {
        Args: { p_purchase_id: string }
        Returns: string
      }
      server_open_resume_share: {
        Args: { p_token: string }
        Returns: {
          allow_comments: boolean
          content: Json
          expires_at: string
          owner_first_name: string
          resume_text: string
          share_id: string
          title: string
        }[]
      }
      server_record_assessment_grades: {
        Args: { p_assessment_id: string; p_feedback: string; p_grades: Json }
        Returns: number
      }
      server_resume_share_comments: {
        Args: { p_token: string }
        Returns: {
          author_name: string
          body: string
          created_at: string
        }[]
      }
      set_primary_resume: { Args: { p_resume_id: string }; Returns: undefined }
      staff_assessment_detail: {
        Args: { p_assessment_id: string }
        Returns: {
          answer: Json
          choices: string[]
          correct_choice: number
          feedback: string
          kind: string
          max_points: number
          points: number
          prompt: string
          question_id: string
          sort_order: number
        }[]
      }
      staff_assessment_questions: {
        Args: { p_type?: string }
        Returns: {
          choices: string[]
          correct_choice: number
          is_active: boolean
          kind: string
          points: number
          prompt: string
          question_id: string
          rubric: string
          sort_order: number
          type: string
        }[]
      }
      staff_bill_timesheets: {
        Args: { p_client_id: string; p_due_days?: number; p_through?: string }
        Returns: string
      }
      staff_ensure_thread: { Args: { p_owner_id: string }; Returns: string }
      staff_inbox: {
        Args: { p_awaiting_only?: boolean; p_only_mine?: boolean }
        Returns: {
          assigned_staff_id: string
          assigned_staff_name: string
          awaiting_reply: boolean
          candidate_code: string
          kind: string
          last_message_at: string
          last_message_from_owner: boolean
          last_message_preview: string
          owner_id: string
          owner_label: string
          owner_waiting_since: string
          thread_id: string
          unread_count: number
        }[]
      }
      staff_save_assessment_question: {
        Args: {
          p_choices: string[]
          p_correct_choice?: number
          p_is_active: boolean
          p_kind: string
          p_points: number
          p_position: number
          p_prompt: string
          p_question_id?: string
          p_rubric?: string
          p_type: string
        }
        Returns: string
      }
      staff_set_redacted_resume: {
        Args: { p_file_path?: string; p_seeker_id: string; p_text: string }
        Returns: undefined
      }
      staff_submit_candidate: {
        Args: { p_application_id: string; p_recruiter_note?: string }
        Returns: string
      }
      start_assessment: { Args: { p_type: string }; Returns: string }
      submit_assessment: { Args: { p_assessment_id: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      account_events: {
        Row: {
          changed_by: string | null
          created_at: string
          email: string
          event: string
          id: string
          reason: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          email: string
          event: string
          id?: string
          reason?: string | null
          user_id?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          email?: string
          event?: string
          id?: string
          reason?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "account_events_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          period_start: string
          seeker_id: string
          tool: string
          updated_at: string
          used_count: number
        }
        ComputedFields: never
        Insert: {
          period_start: string
          seeker_id: string
          tool: string
          updated_at?: string
          used_count?: number
        }
        Update: {
          period_start?: string
          seeker_id?: string
          tool?: string
          updated_at?: string
          used_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_events: {
        Row: {
          created_at: string
          id: string
          period_start: string
          seeker_id: string
          tool: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          period_start: string
          seeker_id: string
          tool: string
        }
        Update: {
          created_at?: string
          id?: string
          period_start?: string
          seeker_id?: string
          tool?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_events_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      application_reminders: {
        Row: {
          application_id: string
          created_at: string
          id: string
          note: string | null
          remind_at: string
          seeker_id: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          id?: string
          note?: string | null
          remind_at: string
          seeker_id: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          created_at?: string
          id?: string
          note?: string | null
          remind_at?: string
          seeker_id?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_reminders_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_reminders_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      application_staff_notes: {
        Row: {
          application_id: string
          created_at: string
          notes: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          notes?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          application_id?: string
          created_at?: string
          notes?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_staff_notes_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_staff_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      application_status_history: {
        Row: {
          application_id: string
          changed_at: string
          changed_by: string | null
          from_status: string | null
          id: string
          seeker_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          seeker_id: string
          to_status: string
        }
        Update: {
          application_id?: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          seeker_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_status_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_status_history_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          applied_at: string | null
          company: string
          id: string
          job_description: string | null
          job_match_id: string | null
          job_order_id: string | null
          job_title: string
          job_url: string | null
          location: string | null
          notes: string | null
          seeker_id: string
          source: string
          status: string | null
          status_changed_at: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          company: string
          id?: string
          job_description?: string | null
          job_match_id?: string | null
          job_order_id?: string | null
          job_title: string
          job_url?: string | null
          location?: string | null
          notes?: string | null
          seeker_id: string
          source?: string
          status?: string | null
          status_changed_at?: string
          updated_at?: string | null
        }
        Update: {
          applied_at?: string | null
          company?: string
          id?: string
          job_description?: string | null
          job_match_id?: string | null
          job_order_id?: string | null
          job_title?: string
          job_url?: string | null
          location?: string | null
          notes?: string | null
          seeker_id?: string
          source?: string
          status?: string | null
          status_changed_at?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_match_id_fkey"
            columns: ["job_match_id"]
            isOneToOne: false
            referencedRelation: "job_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          ai_feedback: string | null
          completed_at: string | null
          created_at: string | null
          id: string
          max_points: number | null
          points: number | null
          question_ids: string[]
          question_results: Json | null
          responses: Json | null
          score: number | null
          scored_at: string | null
          seeker_id: string
          started_at: string
          status: string
          submitted_at: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_feedback?: string | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          max_points?: number | null
          points?: number | null
          question_ids?: string[]
          question_results?: Json | null
          responses?: Json | null
          score?: number | null
          scored_at?: string | null
          seeker_id: string
          started_at?: string
          status?: string
          submitted_at?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          ai_feedback?: string | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          max_points?: number | null
          points?: number | null
          question_ids?: string[]
          question_results?: Json | null
          responses?: Json | null
          score?: number | null
          scored_at?: string | null
          seeker_id?: string
          started_at?: string
          status?: string
          submitted_at?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_reviews: {
        Row: {
          application_id: string
          client_id: string
          client_note_to_bria: string | null
          created_at: string | null
          decision: string | null
          id: string
          job_order_id: string
          recruiter_note: string | null
          reviewed_at: string | null
          seeker_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          client_id: string
          client_note_to_bria?: string | null
          created_at?: string | null
          decision?: string | null
          id?: string
          job_order_id: string
          recruiter_note?: string | null
          reviewed_at?: string | null
          seeker_id: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          client_id?: string
          client_note_to_bria?: string | null
          created_at?: string | null
          decision?: string | null
          id?: string
          job_order_id?: string
          recruiter_note?: string | null
          reviewed_at?: string | null
          seeker_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_reviews_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_reviews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_reviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_reviews_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_profiles: {
        Row: {
          assigned_staff_id: string | null
          billing_email: string | null
          company_name: string | null
          company_size: string | null
          id: string
          industry: string | null
          onboarding_complete: boolean | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_staff_id?: string | null
          billing_email?: string | null
          company_name?: string | null
          company_size?: string | null
          id: string
          industry?: string | null
          onboarding_complete?: boolean | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          assigned_staff_id?: string | null
          billing_email?: string | null
          company_name?: string | null
          company_size?: string | null
          id?: string
          industry?: string | null
          onboarding_complete?: boolean | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_profiles_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coaching_packages: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_published: boolean
          price_cents: number
          session_count: number
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          price_cents: number
          session_count: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          price_cents?: number
          session_count?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      coaching_sessions: {
        Row: {
          coach_id: string | null
          created_at: string
          id: string
          package_id: string | null
          scheduled_at: string | null
          seeker_id: string
          seeker_note: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          coach_id?: string | null
          created_at?: string
          id?: string
          package_id?: string | null
          scheduled_at?: string | null
          seeker_id: string
          seeker_note?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          coach_id?: string | null
          created_at?: string
          id?: string
          package_id?: string | null
          scheduled_at?: string | null
          seeker_id?: string
          seeker_note?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaching_sessions_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_sessions_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "coaching_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_sessions_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cover_letters: {
        Row: {
          application_id: string | null
          body: string
          company: string | null
          created_at: string
          id: string
          job_match_id: string | null
          job_title: string | null
          seeker_id: string
          source: string
          title: string
          tone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          body?: string
          company?: string | null
          created_at?: string
          id?: string
          job_match_id?: string | null
          job_title?: string | null
          seeker_id: string
          source?: string
          title: string
          tone?: string
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          body?: string
          company?: string | null
          created_at?: string
          id?: string
          job_match_id?: string | null
          job_title?: string | null
          seeker_id?: string
          source?: string
          title?: string
          tone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cover_letters_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cover_letters_job_match_id_fkey"
            columns: ["job_match_id"]
            isOneToOne: false
            referencedRelation: "job_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cover_letters_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_session_answers: {
        Row: {
          answer: string | null
          answered_at: string | null
          created_at: string
          feedback: Json | null
          graded_at: string | null
          id: string
          position: number
          question: string
          score: number | null
          seeker_id: string
          session_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          created_at?: string
          feedback?: Json | null
          graded_at?: string | null
          id?: string
          position: number
          question: string
          score?: number | null
          seeker_id: string
          session_id: string
          updated_at?: string
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          created_at?: string
          feedback?: Json | null
          graded_at?: string | null
          id?: string
          position?: number
          question?: string
          score?: number | null
          seeker_id?: string
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_session_answers_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_session_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_sessions: {
        Row: {
          application_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          job_match_id: string | null
          mode: string
          overall_feedback: string | null
          overall_score: number | null
          role_title: string
          seeker_id: string
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          job_match_id?: string | null
          mode?: string
          overall_feedback?: string | null
          overall_score?: number | null
          role_title: string
          seeker_id: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          job_match_id?: string | null
          mode?: string
          overall_feedback?: string | null
          overall_score?: number | null
          role_title?: string
          seeker_id?: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_sessions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_sessions_job_match_id_fkey"
            columns: ["job_match_id"]
            isOneToOne: false
            referencedRelation: "job_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_sessions_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      interviews: {
        Row: {
          application_id: string
          client_id: string | null
          created_at: string
          created_by: string | null
          duration_minutes: number
          format: string
          id: string
          job_order_id: string | null
          location_or_link: string | null
          notes: string | null
          reminder_sent_at: string | null
          scheduled_at: string
          seeker_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          format?: string
          id?: string
          job_order_id?: string | null
          location_or_link?: string | null
          notes?: string | null
          reminder_sent_at?: string | null
          scheduled_at: string
          seeker_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          format?: string
          id?: string
          job_order_id?: string | null
          location_or_link?: string | null
          notes?: string | null
          reminder_sent_at?: string | null
          scheduled_at?: string
          seeker_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interviews_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          client_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          invoice_number: string
          invoice_type: string
          job_order_id: string | null
          line_items: Json | null
          paid_at: string | null
          placement_id: string | null
          sent_at: string | null
          status: string | null
          stripe_payment_intent: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          invoice_number: string
          invoice_type?: string
          job_order_id?: string | null
          line_items?: Json | null
          paid_at?: string | null
          placement_id?: string | null
          sent_at?: string | null
          status?: string | null
          stripe_payment_intent?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          client_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string
          invoice_type?: string
          job_order_id?: string | null
          line_items?: Json | null
          paid_at?: string | null
          placement_id?: string | null
          sent_at?: string | null
          status?: string | null
          stripe_payment_intent?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
        ]
      }
      job_matches: {
        Row: {
          applied_at: string | null
          company: string
          created_at: string | null
          description_snippet: string | null
          external_id: string | null
          generated_at: string
          id: string
          is_favorited: boolean | null
          is_hidden: boolean | null
          is_transferable: boolean | null
          job_order_id: string | null
          job_title: string
          job_type: string | null
          job_url: string | null
          listing_status: string
          location: string | null
          match_percentage: number | null
          missing_keywords: string[] | null
          must_have_hits: string[] | null
          posted_date: string | null
          qualification_tag: string | null
          resume_id: string | null
          salary_max: number | null
          salary_min: number | null
          seeker_id: string
          source: string | null
          transferable_rationale: string | null
          updated_at: string
          why_not_qualified: string[] | null
          why_qualified: string[] | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          company: string
          created_at?: string | null
          description_snippet?: string | null
          external_id?: string | null
          generated_at?: string
          id?: string
          is_favorited?: boolean | null
          is_hidden?: boolean | null
          is_transferable?: boolean | null
          job_order_id?: string | null
          job_title: string
          job_type?: string | null
          job_url?: string | null
          listing_status?: string
          location?: string | null
          match_percentage?: number | null
          missing_keywords?: string[] | null
          must_have_hits?: string[] | null
          posted_date?: string | null
          qualification_tag?: string | null
          resume_id?: string | null
          salary_max?: number | null
          salary_min?: number | null
          seeker_id: string
          source?: string | null
          transferable_rationale?: string | null
          updated_at?: string
          why_not_qualified?: string[] | null
          why_qualified?: string[] | null
        }
        Update: {
          applied_at?: string | null
          company?: string
          created_at?: string | null
          description_snippet?: string | null
          external_id?: string | null
          generated_at?: string
          id?: string
          is_favorited?: boolean | null
          is_hidden?: boolean | null
          is_transferable?: boolean | null
          job_order_id?: string | null
          job_title?: string
          job_type?: string | null
          job_url?: string | null
          listing_status?: string
          location?: string | null
          match_percentage?: number | null
          missing_keywords?: string[] | null
          must_have_hits?: string[] | null
          posted_date?: string | null
          qualification_tag?: string | null
          resume_id?: string | null
          salary_max?: number | null
          salary_min?: number | null
          seeker_id?: string
          source?: string | null
          transferable_rationale?: string | null
          updated_at?: string
          why_not_qualified?: string[] | null
          why_qualified?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "job_matches_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_matches_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_matches_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_orders: {
        Row: {
          assigned_staff_id: string | null
          cancelled_reason: string | null
          client_id: string
          created_at: string | null
          description: string | null
          id: string
          job_type: string | null
          location: string | null
          openings: number
          openings_filled: number
          pay_max: number | null
          pay_min: number | null
          pay_period: string | null
          required_skills: string[]
          requirements: string | null
          start_date: string | null
          status: string | null
          status_changed_at: string
          title: string
          updated_at: string | null
          urgency: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_staff_id?: string | null
          cancelled_reason?: string | null
          client_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          job_type?: string | null
          location?: string | null
          openings?: number
          openings_filled?: number
          pay_max?: number | null
          pay_min?: number | null
          pay_period?: string | null
          required_skills?: string[]
          requirements?: string | null
          start_date?: string | null
          status?: string | null
          status_changed_at?: string
          title: string
          updated_at?: string | null
          urgency?: string | null
        }
        Update: {
          assigned_staff_id?: string | null
          cancelled_reason?: string | null
          client_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          job_type?: string | null
          location?: string | null
          openings?: number
          openings_filled?: number
          pay_max?: number | null
          pay_min?: number | null
          pay_period?: string | null
          required_skills?: string[]
          requirements?: string | null
          start_date?: string | null
          status?: string | null
          status_changed_at?: string
          title?: string
          updated_at?: string | null
          urgency?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_orders_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_content: {
        Row: {
          audience: string
          body: string | null
          created_at: string
          created_by: string | null
          id: string
          is_premium: boolean
          is_published: boolean
          kind: string
          position: number
          published_at: string | null
          slug: string
          summary: string | null
          tags: string[]
          title: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_premium?: boolean
          is_published?: boolean
          kind: string
          position?: number
          published_at?: string | null
          slug: string
          summary?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          audience?: string
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_premium?: boolean
          is_published?: boolean
          kind?: string
          position?: number
          published_at?: string | null
          slug?: string
          summary?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_content_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_progress: {
        Row: {
          completed_at: string | null
          content_id: string
          created_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          content_id: string
          created_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          content_id?: string
          created_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "learning_content"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_response_times: {
        Row: {
          id: string
          is_first_reply: boolean
          replied_at: string
          replied_by: string | null
          thread_id: string
          waiting_since: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_first_reply?: boolean
          replied_at: string
          replied_by?: string | null
          thread_id: string
          waiting_since: string
        }
        Update: {
          id?: string
          is_first_reply?: boolean
          replied_at?: string
          replied_by?: string | null
          thread_id?: string
          waiting_since?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_response_times_replied_by_fkey"
            columns: ["replied_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_response_times_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      message_threads: {
        Row: {
          assigned_staff_id: string | null
          awaiting_reply: boolean
          created_at: string
          first_staff_reply_at: string | null
          id: string
          kind: string
          last_message_at: string | null
          last_message_by: string | null
          owner_id: string
          owner_waiting_since: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_staff_id?: string | null
          awaiting_reply?: boolean
          created_at?: string
          first_staff_reply_at?: string | null
          id?: string
          kind: string
          last_message_at?: string | null
          last_message_by?: string | null
          owner_id: string
          owner_waiting_since?: string | null
          updated_at?: string
        }
        Update: {
          assigned_staff_id?: string | null
          awaiting_reply?: boolean
          created_at?: string
          first_staff_reply_at?: string | null
          id?: string
          kind?: string
          last_message_at?: string | null
          last_message_by?: string | null
          owner_id?: string
          owner_waiting_since?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_threads_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_last_message_by_fkey"
            columns: ["last_message_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string | null
          id: string
          is_read: boolean | null
          recipient_id: string | null
          sender_id: string
          thread_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          recipient_id?: string | null
          sender_id: string
          thread_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          recipient_id?: string | null
          sender_id?: string
          thread_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      networking_contacts: {
        Row: {
          company: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          last_contacted_at: string | null
          linkedin_url: string | null
          next_follow_up_at: string | null
          notes: string | null
          relationship: string | null
          role_title: string | null
          seeker_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          last_contacted_at?: string | null
          linkedin_url?: string | null
          next_follow_up_at?: string | null
          notes?: string | null
          relationship?: string | null
          role_title?: string | null
          seeker_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          last_contacted_at?: string | null
          linkedin_url?: string | null
          next_follow_up_at?: string | null
          notes?: string | null
          relationship?: string | null
          role_title?: string | null
          seeker_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "networking_contacts_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          email_events: string[]
          muted_events: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_events?: string[]
          muted_events?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_events?: string[]
          muted_events?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string | null
          entity_id: string | null
          event: string
          id: string
          is_read: boolean | null
          link: string | null
          read_at: string | null
          title: string
          type: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string | null
          entity_id?: string | null
          event?: string
          id?: string
          is_read?: boolean | null
          link?: string | null
          read_at?: string | null
          title: string
          type?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string | null
          entity_id?: string | null
          event?: string
          id?: string
          is_read?: boolean | null
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_messages: {
        Row: {
          body: string
          channel: string
          contact_id: string | null
          created_at: string
          goal: string
          id: string
          seeker_id: string
          sent_at: string | null
          source: string
          status: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: string
          contact_id?: string | null
          created_at?: string
          goal: string
          id?: string
          seeker_id: string
          sent_at?: string | null
          source?: string
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: string
          contact_id?: string | null
          created_at?: string
          goal?: string
          id?: string
          seeker_id?: string
          sent_at?: string | null
          source?: string
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outreach_messages_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "networking_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_messages_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      placement_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          note: string | null
          placement_id: string
          status: string
          status_date: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          placement_id: string
          status: string
          status_date?: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          placement_id?: string
          status?: string
          status_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "placement_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_status_history_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
        ]
      }
      placements: {
        Row: {
          application_id: string
          bill_rate: number | null
          billing_type: string
          client_id: string
          created_at: string
          fee_amount: number | null
          hire_date: string
          id: string
          invoice_id: string | null
          job_order_id: string
          job_type: string
          pay_period: string | null
          pay_rate: number | null
          recorded_by: string | null
          seeker_id: string
          start_date: string | null
          status: string
          status_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          bill_rate?: number | null
          billing_type: string
          client_id: string
          created_at?: string
          fee_amount?: number | null
          hire_date: string
          id?: string
          invoice_id?: string | null
          job_order_id: string
          job_type: string
          pay_period?: string | null
          pay_rate?: number | null
          recorded_by?: string | null
          seeker_id: string
          start_date?: string | null
          status?: string
          status_date?: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          bill_rate?: number | null
          billing_type?: string
          client_id?: string
          created_at?: string
          fee_amount?: number | null
          hire_date?: string
          id?: string
          invoice_id?: string | null
          job_order_id?: string
          job_type?: string
          pay_period?: string | null
          pay_rate?: number | null
          recorded_by?: string | null
          seeker_id?: string
          start_date?: string | null
          status?: string
          status_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "placements_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_limits: {
        Row: {
          monthly_limit: number | null
          plan: string
          tool: string
        }
        ComputedFields: never
        Insert: {
          monthly_limit?: number | null
          plan: string
          tool: string
        }
        Update: {
          monthly_limit?: number | null
          plan?: string
          tool?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          deactivated_at: string | null
          email: string
          full_name: string | null
          id: string
          location: string | null
          phone: string | null
          role: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          deactivated_at?: string | null
          email: string
          full_name?: string | null
          id: string
          location?: string | null
          phone?: string | null
          role?: string
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          deactivated_at?: string | null
          email?: string
          full_name?: string | null
          id?: string
          location?: string | null
          phone?: string | null
          role?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      resume_scores: {
        Row: {
          created_at: string
          grade: string | null
          id: string
          resume_id: string
          score: number
          seeker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade?: string | null
          id?: string
          resume_id: string
          score: number
          seeker_id: string
        }
        Update: {
          created_at?: string
          grade?: string | null
          id?: string
          resume_id?: string
          score?: number
          seeker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resume_scores_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resume_scores_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      resume_share_comments: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          is_resolved: boolean
          seeker_id: string
          share_id: string
          updated_at: string
          visible_on_link: boolean
        }
        ComputedFields: never
        Insert: {
          author_name: string
          body: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          seeker_id: string
          share_id: string
          updated_at?: string
          visible_on_link?: boolean
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          seeker_id?: string
          share_id?: string
          updated_at?: string
          visible_on_link?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "resume_share_comments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resume_share_comments_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "resume_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      resume_shares: {
        Row: {
          allow_comments: boolean
          created_at: string
          expires_at: string | null
          id: string
          last_viewed_at: string | null
          resume_id: string
          revoked_at: string | null
          seeker_id: string
          token: string
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          allow_comments?: boolean
          created_at?: string
          expires_at?: string | null
          id?: string
          last_viewed_at?: string | null
          resume_id: string
          revoked_at?: string | null
          seeker_id: string
          token?: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          allow_comments?: boolean
          created_at?: string
          expires_at?: string | null
          id?: string
          last_viewed_at?: string | null
          resume_id?: string
          revoked_at?: string | null
          seeker_id?: string
          token?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "resume_shares_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resume_shares_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      resumes: {
        Row: {
          ai_feedback: Json | null
          ai_grade: string | null
          ai_score: number | null
          content: NonNullable<Json>
          created_at: string
          extraction_error: string | null
          extraction_status: string
          file_mime: string | null
          file_name: string | null
          file_path: string | null
          id: string
          is_primary: boolean
          resume_text: string | null
          scored_at: string | null
          seeker_id: string
          source: string
          tailored_for_application_id: string | null
          tailored_for_job_match_id: string | null
          tailored_for_title: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_feedback?: Json | null
          ai_grade?: string | null
          ai_score?: number | null
          content?: NonNullable<Json>
          created_at?: string
          extraction_error?: string | null
          extraction_status?: string
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          is_primary?: boolean
          resume_text?: string | null
          scored_at?: string | null
          seeker_id: string
          source?: string
          tailored_for_application_id?: string | null
          tailored_for_job_match_id?: string | null
          tailored_for_title?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          ai_feedback?: Json | null
          ai_grade?: string | null
          ai_score?: number | null
          content?: NonNullable<Json>
          created_at?: string
          extraction_error?: string | null
          extraction_status?: string
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          is_primary?: boolean
          resume_text?: string | null
          scored_at?: string | null
          seeker_id?: string
          source?: string
          tailored_for_application_id?: string | null
          tailored_for_job_match_id?: string | null
          tailored_for_title?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumes_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_tailored_for_application_id_fkey"
            columns: ["tailored_for_application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_tailored_for_job_match_id_fkey"
            columns: ["tailored_for_job_match_id"]
            isOneToOne: false
            referencedRelation: "job_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      rewrite_purchases: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          original_bullet: string
          resume_id: string | null
          seeker_id: string
          status: string
          stripe_payment_intent_id: string | null
          target_title: string | null
          unlocked_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          id?: string
          original_bullet: string
          resume_id?: string | null
          seeker_id: string
          status?: string
          stripe_payment_intent_id?: string | null
          target_title?: string | null
          unlocked_at?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          original_bullet?: string
          resume_id?: string | null
          seeker_id?: string
          status?: string
          stripe_payment_intent_id?: string | null
          target_title?: string | null
          unlocked_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rewrite_purchases_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rewrite_purchases_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_changes: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          new_role: string
          old_role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_role: string
          old_role: string
          user_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_role?: string
          old_role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_changes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      search_plans: {
        Row: {
          checklist: NonNullable<Json>
          created_at: string
          seeker_id: string
          stage: string
          stage_changed_at: string
          target_date: string | null
          target_location: string | null
          target_salary_min: number | null
          target_title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          created_at?: string
          seeker_id: string
          stage?: string
          stage_changed_at?: string
          target_date?: string | null
          target_location?: string | null
          target_salary_min?: number | null
          target_title?: string | null
          updated_at?: string
        }
        Update: {
          checklist?: NonNullable<Json>
          created_at?: string
          seeker_id?: string
          stage?: string
          stage_changed_at?: string
          target_date?: string | null
          target_location?: string | null
          target_salary_min?: number | null
          target_title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "search_plans_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seeker_profiles: {
        Row: {
          ai_resume_feedback: Json | null
          ai_resume_grade: string | null
          ai_resume_score: number | null
          candidate_code: string
          desired_salary_max: number | null
          desired_salary_min: number | null
          desired_title: string | null
          education: string | null
          experience_years: number | null
          id: string
          job_type_preference: string | null
          linkedin_url: string | null
          onboarding_complete: boolean | null
          redacted_resume_path: string | null
          redacted_resume_text: string | null
          resume_text: string | null
          resume_url: string | null
          skills: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ai_resume_feedback?: Json | null
          ai_resume_grade?: string | null
          ai_resume_score?: number | null
          candidate_code?: string
          desired_salary_max?: number | null
          desired_salary_min?: number | null
          desired_title?: string | null
          education?: string | null
          experience_years?: number | null
          id: string
          job_type_preference?: string | null
          linkedin_url?: string | null
          onboarding_complete?: boolean | null
          redacted_resume_path?: string | null
          redacted_resume_text?: string | null
          resume_text?: string | null
          resume_url?: string | null
          skills?: string[] | null
          updated_at?: string | null
        }
        Update: {
          ai_resume_feedback?: Json | null
          ai_resume_grade?: string | null
          ai_resume_score?: number | null
          candidate_code?: string
          desired_salary_max?: number | null
          desired_salary_min?: number | null
          desired_title?: string | null
          education?: string | null
          experience_years?: number | null
          id?: string
          job_type_preference?: string | null
          linkedin_url?: string | null
          onboarding_complete?: boolean | null
          redacted_resume_path?: string | null
          redacted_resume_text?: string | null
          resume_text?: string | null
          resume_url?: string | null
          skills?: string[] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seeker_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          plan: string
          seeker_id: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          plan?: string
          seeker_id: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          plan?: string
          seeker_id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          priority: string | null
          related_client_id: string | null
          related_job_order_id: string | null
          related_seeker_id: string | null
          status: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string | null
          related_client_id?: string | null
          related_job_order_id?: string | null
          related_seeker_id?: string | null
          status?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string | null
          related_client_id?: string | null
          related_job_order_id?: string | null
          related_seeker_id?: string | null
          status?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_related_client_id_fkey"
            columns: ["related_client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_related_job_order_id_fkey"
            columns: ["related_job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_related_seeker_id_fkey"
            columns: ["related_seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheets: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          client_note: string | null
          created_at: string
          hours: number
          id: string
          invoice_id: string | null
          notes: string | null
          placement_id: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          client_note?: string | null
          created_at?: string
          hours?: number
          id?: string
          invoice_id?: string | null
          notes?: string | null
          placement_id: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          week_start: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          client_note?: string | null
          created_at?: string
          hours?: number
          id?: string
          invoice_id?: string | null
          notes?: string | null
          placement_id?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheets_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      thread_unread_counts: {
        Row: {
          thread_id: string | null
          unread_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  reporting: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      ai_limit_hits: {
        Row: {
          candidate_code: string | null
          monthly_limit: number | null
          period_start: string | null
          seeker_id: string | null
          tool: string | null
          used_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      ai_usage_by_month: {
        Row: {
          period_start: string | null
          tool: string | null
          uses: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      ai_usage_detail: {
        Row: {
          candidate_code: string | null
          created_at: string | null
          event_id: string | null
          period_start: string | null
          seeker_id: string | null
          tool: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      chat_detail: {
        Row: {
          assigned_staff_id: string | null
          awaiting_reply: boolean | null
          first_reply_minutes: number | null
          kind: string | null
          owner_id: string | null
          started_on: string | null
          thread_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_staff_id?: string | null
          awaiting_reply?: boolean | null
          first_reply_minutes?: never
          kind?: string | null
          owner_id?: string | null
          started_on?: never
          thread_id?: string | null
        }
        Update: {
          assigned_staff_id?: string | null
          awaiting_reply?: boolean | null
          first_reply_minutes?: never
          kind?: string | null
          owner_id?: string | null
          started_on?: never
          thread_id?: string | null
        }
        Relationships: []
      }
      chat_summary: {
        Row: {
          avg_first_reply_minutes: number | null
          employer_conversations: number | null
          seeker_conversations: number | null
          unanswered: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      coaching_detail: {
        Row: {
          candidate_code: string | null
          package_slug: string | null
          price_cents: number | null
          requested_on: string | null
          scheduled_at: string | null
          seeker_id: string | null
          session_id: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      employers_detail: {
        Row: {
          candidates_reviewed: number | null
          client_id: string | null
          company_name: string | null
          employer_no: number | null
          employer_yes: number | null
          job_orders: number | null
          open_job_orders: number | null
          signed_up_on: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      employers_summary: {
        Row: {
          active_employers: number | null
          employer_no: number | null
          employer_yes: number | null
          employers: number | null
          employers_without_job_orders: number | null
          yes_rate_pct: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      hires_by_month: {
        Row: {
          avg_days_to_fill: number | null
          conversions: number | null
          fall_offs: number | null
          hire_month: string | null
          hires: number | null
          job_type: string | null
          placement_fees: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      hiring_funnel: {
        Row: {
          client_company: string | null
          employer_no: number | null
          employer_yes: number | null
          hired: number | null
          interviews: number | null
          job_order_id: string | null
          submitted: number | null
          title: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      hiring_funnel_by_month: {
        Row: {
          hired: number | null
          interviewed: number | null
          interviewed_to_hired_pct: number | null
          month: string | null
          submitted: number | null
          submitted_to_interviewed_pct: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      hiring_interviewed_detail: {
        Row: {
          application_id: string | null
          candidate_code: string | null
          candidate_name: string | null
          client_company: string | null
          client_id: string | null
          interview_id: string | null
          interviewed_month: string | null
          interviewed_on: string | null
          job_order_id: string | null
          job_title: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "interviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "hiring_funnel"
            referencedColumns: ["job_order_id"]
          },
          {
            foreignKeyName: "interviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders_summary"
            referencedColumns: ["job_order_id"]
          },
          {
            foreignKeyName: "interviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "placements_detail"
            referencedColumns: ["job_order_id"]
          },
        ]
      }
      hiring_submitted_detail: {
        Row: {
          application_id: string | null
          candidate_code: string | null
          candidate_name: string | null
          client_company: string | null
          client_id: string | null
          decision: string | null
          job_order_id: string | null
          job_title: string | null
          review_id: string | null
          submitted_month: string | null
          submitted_on: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_reviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "hiring_funnel"
            referencedColumns: ["job_order_id"]
          },
          {
            foreignKeyName: "candidate_reviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders_summary"
            referencedColumns: ["job_order_id"]
          },
          {
            foreignKeyName: "candidate_reviews_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "placements_detail"
            referencedColumns: ["job_order_id"]
          },
        ]
      }
      invoices_detail: {
        Row: {
          amount: number | null
          client_company: string | null
          client_id: string | null
          created_on: string | null
          due_date: string | null
          invoice_id: string | null
          invoice_number: string | null
          invoice_type: string | null
          paid_at: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      job_orders_summary: {
        Row: {
          bucket: string | null
          client_company: string | null
          client_id: string | null
          days_open: number | null
          job_order_id: string | null
          job_type: string | null
          opened_on: string | null
          openings: number | null
          openings_filled: number | null
          status: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      placements_detail: {
        Row: {
          bill_rate: number | null
          billing_type: string | null
          candidate_code: string | null
          candidate_name: string | null
          client_company: string | null
          client_id: string | null
          days_to_fill: number | null
          fee_amount: number | null
          hire_date: string | null
          hire_month: string | null
          job_order_id: string | null
          job_title: string | null
          job_type: string | null
          pay_period: string | null
          pay_rate: number | null
          placement_id: string | null
          start_date: string | null
          status: string | null
          status_date: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      resume_score_changes: {
        Row: {
          candidate_code: string | null
          first_score: number | null
          latest_score: number | null
          score_change: number | null
          scores: number | null
          seeker_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      revenue_summary: {
        Row: {
          coaching_requests: number | null
          invoices_outstanding: number | null
          invoices_overdue: number | null
          invoices_paid: number | null
          placement_fees: number | null
          premium_active: number | null
          premium_mrr_cents: number | null
          rewrite_revenue_cents: number | null
          rewrites_paid: number | null
          rewrites_refunded: number | null
          subscriptions_canceled: number | null
          timesheet_billing: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      rewrites_detail: {
        Row: {
          amount_cents: number | null
          candidate_code: string | null
          created_on: string | null
          purchase_id: string | null
          seeker_id: string | null
          status: string | null
          unlocked_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      seekers_by_stage: {
        Row: {
          search_stage: string | null
          seekers: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      seekers_detail: {
        Row: {
          applications: number | null
          billing_plan: string | null
          candidate_code: string | null
          full_name: string | null
          hired_internal: number | null
          hired_outside: number | null
          interviewing: number | null
          interviews: number | null
          search_stage: string | null
          seeker_id: string | null
          signed_up_on: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      subscriptions_detail: {
        Row: {
          canceled_on: string | null
          candidate_code: string | null
          current_period_end: string | null
          plan: string | null
          seeker_id: string | null
          started_on: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      time_to_fill_by_client: {
        Row: {
          avg_days_to_fill: number | null
          client_company: string | null
          client_id: string | null
          hires: number | null
          max_days_to_fill: number | null
          min_days_to_fill: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      timesheets_detail: {
        Row: {
          bill_rate: number | null
          billable_amount: number | null
          candidate_code: string | null
          candidate_name: string | null
          client_company: string | null
          client_id: string | null
          hours: number | null
          invoice_id: string | null
          job_order_id: string | null
          job_title: string | null
          placement_id: string | null
          status: string | null
          timesheet_id: string | null
          week_start: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "placements_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "hiring_funnel"
            referencedColumns: ["job_order_id"]
          },
          {
            foreignKeyName: "placements_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "job_orders_summary"
            referencedColumns: ["job_order_id"]
          },
          {
            foreignKeyName: "placements_job_order_id_fkey"
            columns: ["job_order_id"]
            isOneToOne: false
            referencedRelation: "placements_detail"
            referencedColumns: ["job_order_id"]
          },
          {
            foreignKeyName: "timesheets_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices_detail"
            referencedColumns: ["invoice_id"]
          },
        ]
      }
    }
    Functions: {
      chat_summary_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          avg_first_reply_minutes: number | null
          employer_conversations: number | null
          seeker_conversations: number | null
          unanswered: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "chat_summary"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      employers_summary_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          active_employers: number | null
          employer_no: number | null
          employer_yes: number | null
          employers: number | null
          employers_without_job_orders: number | null
          yes_rate_pct: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "employers_summary"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      hiring_funnel_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          client_company: string | null
          employer_no: number | null
          employer_yes: number | null
          hired: number | null
          interviews: number | null
          job_order_id: string | null
          submitted: number | null
          title: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "hiring_funnel"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      kpis: {
        Args: { p_from: string; p_to: string }
        Returns: {
          ai_uses: number
          hires: number
          new_employers: number
          new_seekers: number
          rewrite_revenue_cents: number
          rewrites_paid: number
          unanswered_threads: number
        }[]
      }
      resume_score_changes_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          candidate_code: string | null
          first_score: number | null
          latest_score: number | null
          score_change: number | null
          scores: number | null
          seeker_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "resume_score_changes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      revenue_summary_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          coaching_requests: number | null
          invoices_outstanding: number | null
          invoices_overdue: number | null
          invoices_paid: number | null
          placement_fees: number | null
          premium_active: number | null
          premium_mrr_cents: number | null
          rewrite_revenue_cents: number | null
          rewrites_paid: number | null
          rewrites_refunded: number | null
          subscriptions_canceled: number | null
          timesheet_billing: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "revenue_summary"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      seekers_by_stage_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          search_stage: string | null
          seekers: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "seekers_by_stage"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      time_to_fill_by_client_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          avg_days_to_fill: number | null
          client_company: string | null
          client_id: string | null
          hires: number | null
          max_days_to_fill: number | null
          min_days_to_fill: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "time_to_fill_by_client"
          isOneToOne: false
          isSetofReturn: true
        }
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
  api: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
  reporting: {
    Enums: {},
  },
} as const
