// Types for the schema in supabase/migrations.
// Regenerate with: npx supabase gen types typescript --project-id <id> > src/lib/supabase/database.types.ts

type Table<Row, Required extends keyof Row, Optional extends keyof Row = Exclude<keyof Row, Required>> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Pick<Row, Optional>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Profile = {
  id: string;
  base_currency: string;
  timezone: string;
  created_at: string;
};

export type Task = {
  id: string;
  user_id: string;
  title: string;
  due_date: string | null;
  priority: number;
  done: boolean;
  completed_at: string | null;
  created_at: string;
};

export type Expense = {
  id: string;
  user_id: string;
  description: string;
  category: string;
  amount: number;
  currency: string;
  base_currency: string;
  rate_to_base: number;
  amount_base: number;
  spent_on: string;
  source: string | null;
  external_id: string | null;
  created_at: string;
};

export type Habit = {
  id: string;
  user_id: string;
  name: string;
  weekly_target: number;
  archived: boolean;
  created_at: string;
};

export type HabitLog = {
  habit_id: string;
  user_id: string;
  day: string;
};

export type Goal = {
  id: string;
  user_id: string;
  title: string;
  target_date: string | null;
  created_at: string;
};

export type Milestone = {
  id: string;
  goal_id: string;
  user_id: string;
  title: string;
  done: boolean;
  created_at: string;
};

export type CalendarEvent = {
  id: string;
  user_id: string;
  title: string;
  kind: string;
  date: string;
  start_time: string | null;
  notes: string | null;
  created_at: string;
};

export type ApiToken = {
  id: string;
  user_id: string;
  name: string;
  token_hash: string;
  created_at: string;
  last_used_at: string | null;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, "id">;
      tasks: Table<Task, "title">;
      expenses: Table<
        Expense,
        "description" | "amount" | "currency" | "base_currency" | "rate_to_base" | "amount_base"
      >;
      habits: Table<Habit, "name">;
      habit_logs: Table<HabitLog, "habit_id" | "day">;
      goals: Table<Goal, "title">;
      milestones: Table<Milestone, "goal_id" | "title">;
      api_tokens: Table<ApiToken, "token_hash">;
      events: Table<CalendarEvent, "title" | "date">;
    };
    Views: { [_ in never]: never };
    Functions: {
      api_token_profile: {
        Args: { p_token: string };
        Returns: { base_currency: string; timezone: string }[];
      };
      api_log_expense: {
        Args: {
          p_token: string;
          p_description: string;
          p_category: string;
          p_amount: number;
          p_currency: string;
          p_rate_to_base: number;
          p_spent_on: string;
          p_source: string;
          p_external_id: string;
        };
        Returns: { inserted: boolean; base_currency: string; amount_base: number };
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
