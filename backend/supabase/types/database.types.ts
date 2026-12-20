// This file is auto-generated from the live PostgreSQL schema.
//
// The official `supabase gen types typescript` CLI is not available in this
// environment, so the catalog below is read directly from PostgreSQL and
// rendered in the same shape that command produces. Regenerate it after any
// schema change:
//
//   supabase gen types typescript --local > <this file>
//
// Never hand-edit. Column types, nullability and relationships must match the
// migrations or the compiler will accept queries the database rejects.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      "ai_analysis_runs": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string | null;
          "report_type": string;
          "period_start": string;
          "period_end": string;
          "provider": string;
          "model": string;
          "input_hash": string;
          "status": Database['public']['Enums']['ai_run_status'];
          "output_json": Json | null;
          "output_schema_version": number;
          "data_limitations": string | null;
          "error_message": string | null;
          "created_by": string | null;
          "performance_report_id": string | null;
          "created_at": string;
          "started_at": string | null;
          "completed_at": string | null;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id"?: string | null;
          "report_type": string;
          "period_start": string;
          "period_end": string;
          "provider": string;
          "model": string;
          "input_hash": string;
          "status"?: Database['public']['Enums']['ai_run_status'];
          "output_json"?: Json | null;
          "output_schema_version"?: number;
          "data_limitations"?: string | null;
          "error_message"?: string | null;
          "created_by"?: string | null;
          "performance_report_id"?: string | null;
          "created_at"?: string;
          "started_at"?: string | null;
          "completed_at"?: string | null;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string | null;
          "report_type"?: string;
          "period_start"?: string;
          "period_end"?: string;
          "provider"?: string;
          "model"?: string;
          "input_hash"?: string;
          "status"?: Database['public']['Enums']['ai_run_status'];
          "output_json"?: Json | null;
          "output_schema_version"?: number;
          "data_limitations"?: string | null;
          "error_message"?: string | null;
          "created_by"?: string | null;
          "performance_report_id"?: string | null;
          "created_at"?: string;
          "started_at"?: string | null;
          "completed_at"?: string | null;
        }
        Relationships: [
          {
            foreignKeyName: "ai_analysis_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_analysis_runs_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "ai_analysis_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "ai_usage": {
        Row: {
          "id": string;
          "organization_id": string;
          "user_id": string | null;
          "ai_analysis_run_id": string | null;
          "provider": string;
          "model": string;
          "request_type": string;
          "input_tokens": number;
          "output_tokens": number;
          "estimated_cost": number;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "user_id"?: string | null;
          "ai_analysis_run_id"?: string | null;
          "provider": string;
          "model": string;
          "request_type": string;
          "input_tokens"?: number;
          "output_tokens"?: number;
          "estimated_cost"?: number;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "user_id"?: string | null;
          "ai_analysis_run_id"?: string | null;
          "provider"?: string;
          "model"?: string;
          "request_type"?: string;
          "input_tokens"?: number;
          "output_tokens"?: number;
          "estimated_cost"?: number;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_ai_analysis_run_id_fkey"
            columns: ["ai_analysis_run_id"]
            isOneToOne: false
            referencedRelation: "ai_analysis_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "attendance_corrections": {
        Row: {
          "id": string;
          "organization_id": string;
          "attendance_record_id": string;
          "requested_by": string | null;
          "approved_by": string | null;
          "original_data": Json;
          "corrected_data": Json;
          "reason": string;
          "status": Database['public']['Enums']['attendance_correction_status'];
          "created_at": string;
          "approved_at": string | null;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "attendance_record_id": string;
          "requested_by"?: string | null;
          "approved_by"?: string | null;
          "original_data": Json;
          "corrected_data": Json;
          "reason": string;
          "status"?: Database['public']['Enums']['attendance_correction_status'];
          "created_at"?: string;
          "approved_at"?: string | null;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "attendance_record_id"?: string;
          "requested_by"?: string | null;
          "approved_by"?: string | null;
          "original_data"?: Json;
          "corrected_data"?: Json;
          "reason"?: string;
          "status"?: Database['public']['Enums']['attendance_correction_status'];
          "created_at"?: string;
          "approved_at"?: string | null;
        }
        Relationships: [
          {
            foreignKeyName: "attendance_corrections_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_corrections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_corrections_record_fkey"
            columns: ["organization_id", "attendance_record_id"]
            isOneToOne: false
            referencedRelation: "attendance_records"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "attendance_corrections_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "attendance_events": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "event_type": Database['public']['Enums']['attendance_event_type'];
          "event_timestamp": string;
          "source": Database['public']['Enums']['attendance_source'];
          "metadata": Json;
          "created_by": string | null;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "event_type"?: Database['public']['Enums']['attendance_event_type'];
          "event_timestamp": string;
          "source"?: Database['public']['Enums']['attendance_source'];
          "metadata"?: Json;
          "created_by"?: string | null;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "event_type"?: Database['public']['Enums']['attendance_event_type'];
          "event_timestamp"?: string;
          "source"?: Database['public']['Enums']['attendance_source'];
          "metadata"?: Json;
          "created_by"?: string | null;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "attendance_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_events_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "attendance_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "attendance_records": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "attendance_date": string;
          "check_in_at": string | null;
          "check_out_at": string | null;
          "status": Database['public']['Enums']['attendance_status'];
          "late_minutes": number;
          "early_departure_minutes": number;
          "worked_minutes": number;
          "correction_status": Database['public']['Enums']['attendance_correction_status'];
          "notes": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "attendance_date": string;
          "check_in_at"?: string | null;
          "check_out_at"?: string | null;
          "status"?: Database['public']['Enums']['attendance_status'];
          "late_minutes"?: number;
          "early_departure_minutes"?: number;
          "worked_minutes"?: number;
          "correction_status"?: Database['public']['Enums']['attendance_correction_status'];
          "notes"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "attendance_date"?: string;
          "check_in_at"?: string | null;
          "check_out_at"?: string | null;
          "status"?: Database['public']['Enums']['attendance_status'];
          "late_minutes"?: number;
          "early_departure_minutes"?: number;
          "worked_minutes"?: number;
          "correction_status"?: Database['public']['Enums']['attendance_correction_status'];
          "notes"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "attendance_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "attendance_settings": {
        Row: {
          "id": string;
          "organization_id": string;
          "branch_id": string | null;
          "department_id": string | null;
          "work_start_time": string;
          "work_end_time": string;
          "grace_period_minutes": number;
          "late_threshold_minutes": number;
          "half_day_threshold_minutes": number;
          "minimum_work_minutes": number;
          "allow_multiple_sessions": boolean;
          "working_days": unknown[];
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "branch_id"?: string | null;
          "department_id"?: string | null;
          "work_start_time"?: string;
          "work_end_time"?: string;
          "grace_period_minutes"?: number;
          "late_threshold_minutes"?: number;
          "half_day_threshold_minutes"?: number;
          "minimum_work_minutes"?: number;
          "allow_multiple_sessions"?: boolean;
          "working_days"?: unknown[];
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "branch_id"?: string | null;
          "department_id"?: string | null;
          "work_start_time"?: string;
          "work_end_time"?: string;
          "grace_period_minutes"?: number;
          "late_threshold_minutes"?: number;
          "half_day_threshold_minutes"?: number;
          "minimum_work_minutes"?: number;
          "allow_multiple_sessions"?: boolean;
          "working_days"?: unknown[];
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "attendance_settings_branch_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "attendance_settings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_settings_department_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "attendance_settings_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "audit_logs": {
        Row: {
          "id": string;
          "organization_id": string | null;
          "actor_user_id": string | null;
          "actor_role": Database['public']['Enums']['membership_role'] | null;
          "action": string;
          "entity_type": string;
          "entity_id": string | null;
          "metadata": Json;
          "ai_analysis_run_id": string | null;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id"?: string | null;
          "actor_user_id"?: string | null;
          "actor_role"?: Database['public']['Enums']['membership_role'] | null;
          "action": string;
          "entity_type": string;
          "entity_id"?: string | null;
          "metadata"?: Json;
          "ai_analysis_run_id"?: string | null;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string | null;
          "actor_user_id"?: string | null;
          "actor_role"?: Database['public']['Enums']['membership_role'] | null;
          "action"?: string;
          "entity_type"?: string;
          "entity_id"?: string | null;
          "metadata"?: Json;
          "ai_analysis_run_id"?: string | null;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_ai_run_fkey"
            columns: ["ai_analysis_run_id"]
            isOneToOne: false
            referencedRelation: "ai_analysis_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "branches": {
        Row: {
          "id": string;
          "organization_id": string;
          "name": string;
          "code": string | null;
          "address": string | null;
          "city": string | null;
          "country": string | null;
          "timezone": string | null;
          "is_active": boolean;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "name": string;
          "code"?: string | null;
          "address"?: string | null;
          "city"?: string | null;
          "country"?: string | null;
          "timezone"?: string | null;
          "is_active"?: boolean;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "name"?: string;
          "code"?: string | null;
          "address"?: string | null;
          "city"?: string | null;
          "country"?: string | null;
          "timezone"?: string | null;
          "is_active"?: boolean;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "branches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "certifications": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "name": string;
          "issuing_body": string | null;
          "issued_on": string | null;
          "expires_on": string | null;
          "credential_id": string | null;
          "document_file_id": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "name": string;
          "issuing_body"?: string | null;
          "issued_on"?: string | null;
          "expires_on"?: string | null;
          "credential_id"?: string | null;
          "document_file_id"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "name"?: string;
          "issuing_body"?: string | null;
          "issued_on"?: string | null;
          "expires_on"?: string | null;
          "credential_id"?: string | null;
          "document_file_id"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "certifications_document_fkey"
            columns: ["organization_id", "document_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "certifications_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "certifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "departments": {
        Row: {
          "id": string;
          "organization_id": string;
          "branch_id": string | null;
          "name": string;
          "code": string | null;
          "description": string | null;
          "manager_employee_id": string | null;
          "is_active": boolean;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "branch_id"?: string | null;
          "name": string;
          "code"?: string | null;
          "description"?: string | null;
          "manager_employee_id"?: string | null;
          "is_active"?: boolean;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "branch_id"?: string | null;
          "name"?: string;
          "code"?: string | null;
          "description"?: string | null;
          "manager_employee_id"?: string | null;
          "is_active"?: boolean;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "departments_branch_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "departments_manager_fkey"
            columns: ["organization_id", "manager_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "departments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "employee_employment_history": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "branch_id": string | null;
          "department_id": string | null;
          "manager_employee_id": string | null;
          "job_title": string | null;
          "employment_status": Database['public']['Enums']['employee_status'];
          "event_type": Database['public']['Enums']['employment_history_event_type'];
          "effective_from": string;
          "effective_to": string | null;
          "reason": string | null;
          "created_by": string | null;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "branch_id"?: string | null;
          "department_id"?: string | null;
          "manager_employee_id"?: string | null;
          "job_title"?: string | null;
          "employment_status"?: Database['public']['Enums']['employee_status'];
          "event_type"?: Database['public']['Enums']['employment_history_event_type'];
          "effective_from": string;
          "effective_to"?: string | null;
          "reason"?: string | null;
          "created_by"?: string | null;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "branch_id"?: string | null;
          "department_id"?: string | null;
          "manager_employee_id"?: string | null;
          "job_title"?: string | null;
          "employment_status"?: Database['public']['Enums']['employee_status'];
          "event_type"?: Database['public']['Enums']['employment_history_event_type'];
          "effective_from"?: string;
          "effective_to"?: string | null;
          "reason"?: string | null;
          "created_by"?: string | null;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "employee_employment_history_branch_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_employment_history_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_employment_history_department_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_employment_history_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_employment_history_manager_fkey"
            columns: ["organization_id", "manager_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_employment_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "employee_kpis": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "kpi_id": string;
          "period_start": string;
          "period_end": string;
          "actual_value": number | null;
          "progress_percentage": number | null;
          "notes": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "kpi_id": string;
          "period_start": string;
          "period_end": string;
          "actual_value"?: number | null;
          "progress_percentage"?: number | null;
          "notes"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "kpi_id"?: string;
          "period_start"?: string;
          "period_end"?: string;
          "actual_value"?: number | null;
          "progress_percentage"?: number | null;
          "notes"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "employee_kpis_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_kpis_kpi_fkey"
            columns: ["organization_id", "kpi_id"]
            isOneToOne: false
            referencedRelation: "kpis"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_kpis_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "employees": {
        Row: {
          "id": string;
          "organization_id": string;
          "user_id": string | null;
          "employee_number": string;
          "first_name": string;
          "last_name": string;
          "display_name": string | null;
          "email": string | null;
          "phone": string | null;
          "job_title": string | null;
          "branch_id": string | null;
          "department_id": string | null;
          "manager_employee_id": string | null;
          "employment_status": Database['public']['Enums']['employee_status'];
          "hire_date": string;
          "termination_date": string | null;
          "avatar_url": string | null;
          "created_at": string;
          "updated_at": string;
          "deleted_at": string | null;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "user_id"?: string | null;
          "employee_number": string;
          "first_name": string;
          "last_name": string;
          "display_name"?: string | null;
          "email"?: string | null;
          "phone"?: string | null;
          "job_title"?: string | null;
          "branch_id"?: string | null;
          "department_id"?: string | null;
          "manager_employee_id"?: string | null;
          "employment_status"?: Database['public']['Enums']['employee_status'];
          "hire_date": string;
          "termination_date"?: string | null;
          "avatar_url"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
          "deleted_at"?: string | null;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "user_id"?: string | null;
          "employee_number"?: string;
          "first_name"?: string;
          "last_name"?: string;
          "display_name"?: string | null;
          "email"?: string | null;
          "phone"?: string | null;
          "job_title"?: string | null;
          "branch_id"?: string | null;
          "department_id"?: string | null;
          "manager_employee_id"?: string | null;
          "employment_status"?: Database['public']['Enums']['employee_status'];
          "hire_date"?: string;
          "termination_date"?: string | null;
          "avatar_url"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
          "deleted_at"?: string | null;
        }
        Relationships: [
          {
            foreignKeyName: "employees_branch_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_department_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_manager_fkey"
            columns: ["organization_id", "manager_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "feedback": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "author_employee_id": string;
          "feedback_type": Database['public']['Enums']['feedback_type'];
          "visibility": Database['public']['Enums']['feedback_visibility'];
          "content": string;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "author_employee_id": string;
          "feedback_type"?: Database['public']['Enums']['feedback_type'];
          "visibility"?: Database['public']['Enums']['feedback_visibility'];
          "content": string;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "author_employee_id"?: string;
          "feedback_type"?: Database['public']['Enums']['feedback_type'];
          "visibility"?: Database['public']['Enums']['feedback_visibility'];
          "content"?: string;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "feedback_author_fkey"
            columns: ["organization_id", "author_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "feedback_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "feedback_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "files": {
        Row: {
          "id": string;
          "organization_id": string;
          "uploaded_by": string | null;
          "uploaded_by_employee_id": string | null;
          "entity_type": string;
          "entity_id": string | null;
          "storage_bucket": string;
          "storage_path": string;
          "file_name": string;
          "mime_type": string | null;
          "file_size": number | null;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "uploaded_by"?: string | null;
          "uploaded_by_employee_id"?: string | null;
          "entity_type": string;
          "entity_id"?: string | null;
          "storage_bucket": string;
          "storage_path": string;
          "file_name": string;
          "mime_type"?: string | null;
          "file_size"?: number | null;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "uploaded_by"?: string | null;
          "uploaded_by_employee_id"?: string | null;
          "entity_type"?: string;
          "entity_id"?: string | null;
          "storage_bucket"?: string;
          "storage_path"?: string;
          "file_name"?: string;
          "mime_type"?: string | null;
          "file_size"?: number | null;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "files_employee_fkey"
            columns: ["organization_id", "uploaded_by_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "files_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "goals": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "title": string;
          "description": string | null;
          "start_date": string;
          "end_date": string | null;
          "status": Database['public']['Enums']['goal_status'];
          "progress_percentage": number;
          "created_by": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "title": string;
          "description"?: string | null;
          "start_date": string;
          "end_date"?: string | null;
          "status"?: Database['public']['Enums']['goal_status'];
          "progress_percentage"?: number;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "title"?: string;
          "description"?: string | null;
          "start_date"?: string;
          "end_date"?: string | null;
          "status"?: Database['public']['Enums']['goal_status'];
          "progress_percentage"?: number;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "goals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "goals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "kpis": {
        Row: {
          "id": string;
          "organization_id": string;
          "name": string;
          "description": string | null;
          "measurement_type": Database['public']['Enums']['kpi_measurement_type'];
          "target_value": number | null;
          "unit": string | null;
          "is_active": boolean;
          "created_by": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "name": string;
          "description"?: string | null;
          "measurement_type"?: Database['public']['Enums']['kpi_measurement_type'];
          "target_value"?: number | null;
          "unit"?: string | null;
          "is_active"?: boolean;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "name"?: string;
          "description"?: string | null;
          "measurement_type"?: Database['public']['Enums']['kpi_measurement_type'];
          "target_value"?: number | null;
          "unit"?: string | null;
          "is_active"?: boolean;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "kpis_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpis_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "leave_requests": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "leave_type_id": string;
          "start_date": string;
          "end_date": string;
          "reason": string | null;
          "status": Database['public']['Enums']['leave_request_status'];
          "requested_at": string;
          "reviewed_by": string | null;
          "reviewed_at": string | null;
          "review_comment": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "leave_type_id": string;
          "start_date": string;
          "end_date": string;
          "reason"?: string | null;
          "status"?: Database['public']['Enums']['leave_request_status'];
          "requested_at"?: string;
          "reviewed_by"?: string | null;
          "reviewed_at"?: string | null;
          "review_comment"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "leave_type_id"?: string;
          "start_date"?: string;
          "end_date"?: string;
          "reason"?: string | null;
          "status"?: Database['public']['Enums']['leave_request_status'];
          "requested_at"?: string;
          "reviewed_by"?: string | null;
          "reviewed_at"?: string | null;
          "review_comment"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "leave_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_type_fkey"
            columns: ["organization_id", "leave_type_id"]
            isOneToOne: false
            referencedRelation: "leave_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "leave_types": {
        Row: {
          "id": string;
          "organization_id": string;
          "name": string;
          "code": string | null;
          "description": string | null;
          "annual_quota_days": number | null;
          "is_paid": boolean;
          "requires_approval": boolean;
          "is_active": boolean;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "name": string;
          "code"?: string | null;
          "description"?: string | null;
          "annual_quota_days"?: number | null;
          "is_paid"?: boolean;
          "requires_approval"?: boolean;
          "is_active"?: boolean;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "name"?: string;
          "code"?: string | null;
          "description"?: string | null;
          "annual_quota_days"?: number | null;
          "is_paid"?: boolean;
          "requires_approval"?: boolean;
          "is_active"?: boolean;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "leave_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "notification_preferences": {
        Row: {
          "id": string;
          "organization_id": string;
          "user_id": string;
          "notification_type": Database['public']['Enums']['notification_type'];
          "in_app_enabled": boolean;
          "email_enabled": boolean;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "user_id": string;
          "notification_type"?: Database['public']['Enums']['notification_type'];
          "in_app_enabled"?: boolean;
          "email_enabled"?: boolean;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "user_id"?: string;
          "notification_type"?: Database['public']['Enums']['notification_type'];
          "in_app_enabled"?: boolean;
          "email_enabled"?: boolean;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "notifications": {
        Row: {
          "id": string;
          "organization_id": string;
          "recipient_user_id": string;
          "notification_type": Database['public']['Enums']['notification_type'];
          "title": string;
          "body": string | null;
          "status": Database['public']['Enums']['notification_status'];
          "action_url": string | null;
          "idempotency_key": string | null;
          "read_at": string | null;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "recipient_user_id": string;
          "notification_type"?: Database['public']['Enums']['notification_type'];
          "title": string;
          "body"?: string | null;
          "status"?: Database['public']['Enums']['notification_status'];
          "action_url"?: string | null;
          "idempotency_key"?: string | null;
          "read_at"?: string | null;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "recipient_user_id"?: string;
          "notification_type"?: Database['public']['Enums']['notification_type'];
          "title"?: string;
          "body"?: string | null;
          "status"?: Database['public']['Enums']['notification_status'];
          "action_url"?: string | null;
          "idempotency_key"?: string | null;
          "read_at"?: string | null;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "organization_members": {
        Row: {
          "id": string;
          "organization_id": string;
          "user_id": string;
          "role": Database['public']['Enums']['membership_role'];
          "status": Database['public']['Enums']['membership_status'];
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "user_id": string;
          "role"?: Database['public']['Enums']['membership_role'];
          "status"?: Database['public']['Enums']['membership_status'];
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "user_id"?: string;
          "role"?: Database['public']['Enums']['membership_role'];
          "status"?: Database['public']['Enums']['membership_status'];
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "organizations": {
        Row: {
          "id": string;
          "name": string;
          "slug": string;
          "status": Database['public']['Enums']['organization_status'];
          "logo_url": string | null;
          "timezone": string;
          "default_currency": string;
          "description": string | null;
          "locale": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "name": string;
          "slug": string;
          "status"?: Database['public']['Enums']['organization_status'];
          "logo_url"?: string | null;
          "timezone"?: string;
          "default_currency"?: string;
          "description"?: string | null;
          "locale"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "name"?: string;
          "slug"?: string;
          "status"?: Database['public']['Enums']['organization_status'];
          "logo_url"?: string | null;
          "timezone"?: string;
          "default_currency"?: string;
          "description"?: string | null;
          "locale"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
        ]
      };
      "performance_reports": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "period_start": string;
          "period_end": string;
          "report_type": string;
          "summary": string;
          "attendance_observations": Json;
          "task_observations": Json;
          "positive_trends": Json;
          "areas_for_review": Json;
          "recommendations": Json;
          "data_limitations": string;
          "ai_analysis_run_id": string | null;
          "created_by": string | null;
          "reviewed_by": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "period_start": string;
          "period_end": string;
          "report_type"?: string;
          "summary": string;
          "attendance_observations"?: Json;
          "task_observations"?: Json;
          "positive_trends"?: Json;
          "areas_for_review"?: Json;
          "recommendations"?: Json;
          "data_limitations": string;
          "ai_analysis_run_id"?: string | null;
          "created_by"?: string | null;
          "reviewed_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "period_start"?: string;
          "period_end"?: string;
          "report_type"?: string;
          "summary"?: string;
          "attendance_observations"?: Json;
          "task_observations"?: Json;
          "positive_trends"?: Json;
          "areas_for_review"?: Json;
          "recommendations"?: Json;
          "data_limitations"?: string;
          "ai_analysis_run_id"?: string | null;
          "created_by"?: string | null;
          "reviewed_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "performance_reports_ai_run_fkey"
            columns: ["organization_id", "ai_analysis_run_id"]
            isOneToOne: false
            referencedRelation: "ai_analysis_runs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "performance_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "performance_reports_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "performance_reports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "performance_reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "performance_reviews": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "reviewer_employee_id": string;
          "period_start": string;
          "period_end": string;
          "status": Database['public']['Enums']['performance_review_status'];
          "summary": string | null;
          "strengths": string | null;
          "areas_for_improvement": string | null;
          "manager_comments": string | null;
          "employee_comments": string | null;
          "submitted_at": string | null;
          "finalized_at": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "reviewer_employee_id": string;
          "period_start": string;
          "period_end": string;
          "status"?: Database['public']['Enums']['performance_review_status'];
          "summary"?: string | null;
          "strengths"?: string | null;
          "areas_for_improvement"?: string | null;
          "manager_comments"?: string | null;
          "employee_comments"?: string | null;
          "submitted_at"?: string | null;
          "finalized_at"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "reviewer_employee_id"?: string;
          "period_start"?: string;
          "period_end"?: string;
          "status"?: Database['public']['Enums']['performance_review_status'];
          "summary"?: string | null;
          "strengths"?: string | null;
          "areas_for_improvement"?: string | null;
          "manager_comments"?: string | null;
          "employee_comments"?: string | null;
          "submitted_at"?: string | null;
          "finalized_at"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "performance_reviews_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "performance_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "performance_reviews_reviewer_fkey"
            columns: ["organization_id", "reviewer_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "platform_admins": {
        Row: {
          "user_id": string;
          "created_at": string;
          "created_by": string | null;
          "note": string | null;
        }
        Insert: {
          "user_id": string;
          "created_at"?: string;
          "created_by"?: string | null;
          "note"?: string | null;
        }
        Update: {
          "user_id"?: string;
          "created_at"?: string;
          "created_by"?: string | null;
          "note"?: string | null;
        }
        Relationships: [
          {
            foreignKeyName: "platform_admins_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
      "promotions": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "previous_title": string | null;
          "new_title": string;
          "previous_department_id": string | null;
          "new_department_id": string | null;
          "effective_date": string;
          "reason": string | null;
          "created_by": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "previous_title"?: string | null;
          "new_title": string;
          "previous_department_id"?: string | null;
          "new_department_id"?: string | null;
          "effective_date": string;
          "reason"?: string | null;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "previous_title"?: string | null;
          "new_title"?: string;
          "previous_department_id"?: string | null;
          "new_department_id"?: string | null;
          "effective_date"?: string;
          "reason"?: string | null;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "promotions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "promotions_new_department_fkey"
            columns: ["organization_id", "new_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "promotions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_previous_department_fkey"
            columns: ["organization_id", "previous_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "salary_records": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "salary_amount": number;
          "currency": string;
          "effective_from": string;
          "effective_to": string | null;
          "reason": string | null;
          "created_by": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "salary_amount": number;
          "currency": string;
          "effective_from": string;
          "effective_to"?: string | null;
          "reason"?: string | null;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "salary_amount"?: number;
          "currency"?: string;
          "effective_from"?: string;
          "effective_to"?: string | null;
          "reason"?: string | null;
          "created_by"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "salary_records_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salary_records_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "salary_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "task_activity": {
        Row: {
          "id": string;
          "organization_id": string;
          "task_id": string;
          "actor_user_id": string | null;
          "activity_type": Database['public']['Enums']['task_activity_type'];
          "metadata": Json;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "task_id": string;
          "actor_user_id"?: string | null;
          "activity_type"?: Database['public']['Enums']['task_activity_type'];
          "metadata"?: Json;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "task_id"?: string;
          "actor_user_id"?: string | null;
          "activity_type"?: Database['public']['Enums']['task_activity_type'];
          "metadata"?: Json;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "task_activity_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_activity_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_activity_task_fkey"
            columns: ["organization_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "task_assignments": {
        Row: {
          "id": string;
          "organization_id": string;
          "task_id": string;
          "employee_id": string;
          "assigned_by": string | null;
          "assigned_at": string;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "task_id": string;
          "employee_id": string;
          "assigned_by"?: string | null;
          "assigned_at"?: string;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "task_id"?: string;
          "employee_id"?: string;
          "assigned_by"?: string | null;
          "assigned_at"?: string;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "task_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignments_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "task_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignments_task_fkey"
            columns: ["organization_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "task_comments": {
        Row: {
          "id": string;
          "organization_id": string;
          "task_id": string;
          "author_employee_id": string | null;
          "author_user_id": string | null;
          "content": string;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "task_id": string;
          "author_employee_id"?: string | null;
          "author_user_id"?: string | null;
          "content": string;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "task_id"?: string;
          "author_employee_id"?: string | null;
          "author_user_id"?: string | null;
          "content"?: string;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_author_fkey"
            columns: ["organization_id", "author_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "task_comments_author_user_id_fkey"
            columns: ["author_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_comments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_comments_task_fkey"
            columns: ["organization_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "task_dependencies": {
        Row: {
          "id": string;
          "organization_id": string;
          "blocking_task_id": string;
          "blocked_task_id": string;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "blocking_task_id": string;
          "blocked_task_id": string;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "blocking_task_id"?: string;
          "blocked_task_id"?: string;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_blocked_fkey"
            columns: ["organization_id", "blocked_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "task_dependencies_blocking_fkey"
            columns: ["organization_id", "blocking_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "task_dependencies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "task_submission_files": {
        Row: {
          "id": string;
          "organization_id": string;
          "task_submission_id": string;
          "file_id": string;
          "created_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "task_submission_id": string;
          "file_id": string;
          "created_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "task_submission_id"?: string;
          "file_id"?: string;
          "created_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "task_submission_files_file_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "task_submission_files_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_submission_files_submission_fkey"
            columns: ["organization_id", "task_submission_id"]
            isOneToOne: false
            referencedRelation: "task_submissions"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "task_submissions": {
        Row: {
          "id": string;
          "organization_id": string;
          "task_id": string;
          "employee_id": string;
          "submitted_at": string;
          "submission_note": string | null;
          "status": Database['public']['Enums']['task_submission_status'];
          "reviewed_by": string | null;
          "reviewed_at": string | null;
          "review_comment": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "task_id": string;
          "employee_id": string;
          "submitted_at"?: string;
          "submission_note"?: string | null;
          "status"?: Database['public']['Enums']['task_submission_status'];
          "reviewed_by"?: string | null;
          "reviewed_at"?: string | null;
          "review_comment"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "task_id"?: string;
          "employee_id"?: string;
          "submitted_at"?: string;
          "submission_note"?: string | null;
          "status"?: Database['public']['Enums']['task_submission_status'];
          "reviewed_by"?: string | null;
          "reviewed_at"?: string | null;
          "review_comment"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "task_submissions_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "task_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_submissions_task_fkey"
            columns: ["organization_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "tasks": {
        Row: {
          "id": string;
          "organization_id": string;
          "title": string;
          "description": string | null;
          "priority": Database['public']['Enums']['task_priority'];
          "status": Database['public']['Enums']['task_status'];
          "frequency": Database['public']['Enums']['task_frequency'];
          "start_date": string | null;
          "due_date": string | null;
          "created_by": string | null;
          "created_by_employee_id": string | null;
          "department_id": string | null;
          "branch_id": string | null;
          "requires_approval": boolean;
          "parent_task_id": string | null;
          "completed_at": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "title": string;
          "description"?: string | null;
          "priority"?: Database['public']['Enums']['task_priority'];
          "status"?: Database['public']['Enums']['task_status'];
          "frequency"?: Database['public']['Enums']['task_frequency'];
          "start_date"?: string | null;
          "due_date"?: string | null;
          "created_by"?: string | null;
          "created_by_employee_id"?: string | null;
          "department_id"?: string | null;
          "branch_id"?: string | null;
          "requires_approval"?: boolean;
          "parent_task_id"?: string | null;
          "completed_at"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "title"?: string;
          "description"?: string | null;
          "priority"?: Database['public']['Enums']['task_priority'];
          "status"?: Database['public']['Enums']['task_status'];
          "frequency"?: Database['public']['Enums']['task_frequency'];
          "start_date"?: string | null;
          "due_date"?: string | null;
          "created_by"?: string | null;
          "created_by_employee_id"?: string | null;
          "department_id"?: string | null;
          "branch_id"?: string | null;
          "requires_approval"?: boolean;
          "parent_task_id"?: string | null;
          "completed_at"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "tasks_branch_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_department_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "tasks_employee_fkey"
            columns: ["organization_id", "created_by_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_parent_fkey"
            columns: ["organization_id", "parent_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      };
      "training_records": {
        Row: {
          "id": string;
          "organization_id": string;
          "employee_id": string;
          "title": string;
          "provider": string | null;
          "start_date": string | null;
          "end_date": string | null;
          "completion_status": string;
          "score": number | null;
          "certificate_file_id": string | null;
          "notes": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id"?: string;
          "organization_id": string;
          "employee_id": string;
          "title": string;
          "provider"?: string | null;
          "start_date"?: string | null;
          "end_date"?: string | null;
          "completion_status"?: string;
          "score"?: number | null;
          "certificate_file_id"?: string | null;
          "notes"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "organization_id"?: string;
          "employee_id"?: string;
          "title"?: string;
          "provider"?: string | null;
          "start_date"?: string | null;
          "end_date"?: string | null;
          "completion_status"?: string;
          "score"?: number | null;
          "certificate_file_id"?: string | null;
          "notes"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "training_records_certificate_fkey"
            columns: ["organization_id", "certificate_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "training_records_employee_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "training_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      };
      "user_profiles": {
        Row: {
          "id": string;
          "full_name": string | null;
          "avatar_url": string | null;
          "phone": string | null;
          "created_at": string;
          "updated_at": string;
        }
        Insert: {
          "id": string;
          "full_name"?: string | null;
          "avatar_url"?: string | null;
          "phone"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Update: {
          "id"?: string;
          "full_name"?: string | null;
          "avatar_url"?: string | null;
          "phone"?: string | null;
          "created_at"?: string;
          "updated_at"?: string;
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      };
    }
    Views: {
      [_ in never]: never
    };
    Functions: {
      /**
       * Self-service onboarding. Creates the organization, the owner profile, the
       * owner membership as ACTIVE ORGANIZATION_ADMIN, and the ORGANIZATION_CREATED /
       * FIRST_ADMIN_ASSIGNED audit rows in one transaction.
       *
       * Callable only by `service_role` — EXECUTE is revoked from PUBLIC, `anon` and
       * `authenticated` in migration 016. It is the only privileged write path in
       * the application, and it exists because the RLS policies cannot admit a
       * tenant that has no members yet.
       */
      provision_organization_with_owner: {
        Args: {
          p_owner_user_id: string
          p_organization_name: string
          p_organization_slug: string
          p_owner_full_name: string
          p_timezone: string
        }
        Returns: {
          name: string
          organization_id: string
          slug: string
        }[]
      }
    };
    Enums: {
            ai_run_status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
            attendance_correction_status: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'
            attendance_event_type: 'CHECK_IN' | 'CHECK_OUT'
            attendance_source: 'WEB' | 'MOBILE' | 'QR' | 'BIOMETRIC' | 'ADMIN_CORRECTION' | 'API'
            attendance_status: 'PRESENT' | 'LATE' | 'ABSENT' | 'HALF_DAY' | 'LEAVE' | 'EARLY_DEPARTURE' | 'MISSING_CHECKOUT'
            employee_status: 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'INACTIVE' | 'TERMINATED'
            employment_history_event_type: 'JOINED' | 'DEPARTMENT_CHANGE' | 'BRANCH_CHANGE' | 'ROLE_CHANGE' | 'PROMOTION' | 'SALARY_CHANGE' | 'STATUS_CHANGE' | 'LEAVE' | 'TERMINATION' | 'CORRECTION'
            feedback_type: 'PRAISE' | 'CONSTRUCTIVE' | 'PEER' | 'MANAGER' | 'SELF'
            feedback_visibility: 'MANAGERS' | 'HR_ONLY' | 'RESTRICTED'
            goal_status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ON_TRACK' | 'AT_RISK' | 'COMPLETED' | 'CANCELLED'
            kpi_measurement_type: 'NUMERIC' | 'PERCENTAGE' | 'BOOLEAN' | 'TEXT'
            leave_request_status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
            membership_role: 'PLATFORM_SUPER_ADMIN' | 'ORGANIZATION_ADMIN' | 'HR_ADMIN' | 'MANAGER' | 'EMPLOYEE'
            membership_status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'REMOVED'
            notification_status: 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED' | 'READ'
            notification_type: 'TASK_ASSIGNED' | 'TASK_DUE' | 'TASK_OVERDUE' | 'TASK_APPROVED' | 'TASK_REJECTED' | 'ATTENDANCE_REMINDER' | 'MISSING_CHECKOUT' | 'LEAVE_REQUESTED' | 'LEAVE_APPROVED' | 'LEAVE_REJECTED' | 'PERFORMANCE_REPORT_READY' | 'DAILY_MUSTER_READY'
            organization_status: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'
            performance_review_status: 'DRAFT' | 'SUBMITTED' | 'ACKNOWLEDGED' | 'FINALIZED'
            task_activity_type: 'TASK_CREATED' | 'TASK_ASSIGNED' | 'TASK_UNASSIGNED' | 'TASK_STARTED' | 'TASK_UPDATED' | 'TASK_SUBMITTED' | 'TASK_APPROVED' | 'TASK_REJECTED' | 'TASK_COMPLETED' | 'TASK_CANCELLED' | 'DEADLINE_CHANGED' | 'PRIORITY_CHANGED' | 'COMMENT_ADDED' | 'DEPENDENCY_ADDED'
            task_frequency: 'ONE_TIME' | 'DAILY' | 'WEEKLY' | 'MONTHLY'
            task_priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
            task_status: 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'COMPLETED' | 'BLOCKED' | 'REJECTED' | 'CANCELLED'
            task_submission_status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED'
    };
    CompositeTypes: {
      [_ in never]: never
    };
  };
}
