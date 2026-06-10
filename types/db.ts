/**
 * Tipos do banco — Jogo do Palpite.
 *
 * TODO(lucas, 2026-06-09): regenerar este arquivo via `npm run db:types`
 * (supabase gen types typescript) assim que existir um projeto Supabase
 * remoto/local. Por ora é MANUAL e espelha supabase/migrations/001_init_schema.sql.
 * Manter sincronizado à mão até o projeto Supabase existir; depois, gerado.
 *
 * Formato compatível com o que `@supabase/supabase-js` espera no genérico
 * `SupabaseClient<Database>` (Row/Insert/Update por tabela).
 */

export type Database = {
  public: {
    Tables: {
      questions: {
        Row: {
          id: string;
          prompt: string;
          /**
           * Resposta numérica correta. SEGREDO: o GRANT de coluna (migration 005)
           * revoga o SELECT desta coluna para anon/authenticated. Só o
           * service client (Server Actions) consegue lê-la.
           */
          answer: number;
          unit: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          prompt: string;
          answer: number;
          unit?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          prompt?: string;
          answer?: number;
          unit?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          code: string;
          host_id: string;
          status: 'lobby' | 'question' | 'reveal' | 'finished';
          /** Nº de rodadas escolhido pelo host (3|5|10 — migration 008 / PB-005). */
          total_rounds: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          host_id: string;
          status?: 'lobby' | 'question' | 'reveal' | 'finished';
          total_rounds?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          host_id?: string;
          status?: 'lobby' | 'question' | 'reveal' | 'finished';
          total_rounds?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      players: {
        Row: {
          id: string;
          room_id: string;
          name: string;
          client_id: string;
          score: number;
          joined_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          name: string;
          client_id: string;
          score?: number;
          joined_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          name?: string;
          client_id?: string;
          score?: number;
          joined_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'players_room_id_fkey';
            columns: ['room_id'];
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      rounds: {
        Row: {
          id: string;
          room_id: string;
          question: string;
          correct_answer: number;
          status: 'open' | 'closed';
          created_at: string;
          /** Instante absoluto de término (ADR-002). null = sem timer (rodada legada). */
          ends_at: string | null;
          /** Duração da rodada em segundos (default 30 — migration 004). */
          duration_seconds: number;
          /** Pergunta sorteada do banco (PB-003 / migration 005). null = rodada legada digitada. */
          question_id: string | null;
          /** Quantos jogadores já enviaram palpite (ADR-004 / migration 006). Desnormalizado p/ Realtime do contador. */
          guess_count: number;
        };
        Insert: {
          id?: string;
          room_id: string;
          question: string;
          correct_answer: number;
          status?: 'open' | 'closed';
          created_at?: string;
          ends_at?: string | null;
          duration_seconds?: number;
          question_id?: string | null;
          guess_count?: number;
        };
        Update: {
          id?: string;
          room_id?: string;
          question?: string;
          correct_answer?: number;
          status?: 'open' | 'closed';
          created_at?: string;
          ends_at?: string | null;
          duration_seconds?: number;
          question_id?: string | null;
          guess_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'rounds_room_id_fkey';
            columns: ['room_id'];
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rounds_question_id_fkey';
            columns: ['question_id'];
            referencedRelation: 'questions';
            referencedColumns: ['id'];
          },
        ];
      };
      guesses: {
        Row: {
          id: string;
          round_id: string;
          player_id: string;
          value: number;
          submitted_at: string;
        };
        Insert: {
          id?: string;
          round_id: string;
          player_id: string;
          value: number;
          submitted_at?: string;
        };
        Update: {
          id?: string;
          round_id?: string;
          player_id?: string;
          value?: number;
          submitted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'guesses_round_id_fkey';
            columns: ['round_id'];
            referencedRelation: 'rounds';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'guesses_player_id_fkey';
            columns: ['player_id'];
            referencedRelation: 'players';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

/** Atalhos de conveniência para uso no app. */
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];

export type Question = Tables<'questions'>;
export type Room = Tables<'rooms'>;
export type Player = Tables<'players'>;
export type Round = Tables<'rounds'>;
export type Guess = Tables<'guesses'>;
