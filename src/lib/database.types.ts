export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      dance_votes: {
        Row: {
          created_at: string;
          dance_slug: string;
          id: string;
          recording_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dance_slug: string;
          id?: string;
          recording_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          dance_slug?: string;
          id?: string;
          recording_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dance_votes_dance_slug_fkey';
            columns: ['dance_slug'];
            isOneToOne: false;
            referencedRelation: 'dances';
            referencedColumns: ['slug'];
          },
          {
            foreignKeyName: 'dance_votes_recording_id_fkey';
            columns: ['recording_id'];
            isOneToOne: false;
            referencedRelation: 'recordings';
            referencedColumns: ['id'];
          },
        ];
      };
      dances: {
        Row: {
          beats_per_bar: number;
          category: Database['public']['Enums']['dance_category'];
          meter: Database['public']['Enums']['meter_type'];
          name_de: string;
          slug: string;
          tempo_source: string;
          tpm_max: number | null;
          tpm_min: number | null;
        };
        ComputedFields: never;
        Insert: {
          beats_per_bar: number;
          category: Database['public']['Enums']['dance_category'];
          meter: Database['public']['Enums']['meter_type'];
          name_de: string;
          slug: string;
          tempo_source: string;
          tpm_max?: number | null;
          tpm_min?: number | null;
        };
        Update: {
          beats_per_bar?: number;
          category?: Database['public']['Enums']['dance_category'];
          meter?: Database['public']['Enums']['meter_type'];
          name_de?: string;
          slug?: string;
          tempo_source?: string;
          tpm_max?: number | null;
          tpm_min?: number | null;
        };
        Relationships: [];
      };
      measurements: {
        Row: {
          bpm: number;
          confidence: number | null;
          created_at: string;
          id: string;
          meter: Database['public']['Enums']['meter_type'] | null;
          recording_id: string | null;
          source: Database['public']['Enums']['measurement_source'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bpm: number;
          confidence?: number | null;
          created_at?: string;
          id?: string;
          meter?: Database['public']['Enums']['meter_type'] | null;
          recording_id?: string | null;
          source: Database['public']['Enums']['measurement_source'];
          user_id?: string;
        };
        Update: {
          bpm?: number;
          confidence?: number | null;
          created_at?: string;
          id?: string;
          meter?: Database['public']['Enums']['meter_type'] | null;
          recording_id?: string | null;
          source?: Database['public']['Enums']['measurement_source'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'measurements_recording_id_fkey';
            columns: ['recording_id'];
            isOneToOne: false;
            referencedRelation: 'recordings';
            referencedColumns: ['id'];
          },
        ];
      };
      recordings: {
        Row: {
          artist: string;
          created_at: string;
          created_by: string | null;
          duration_ms: number | null;
          fingerprint: string | null;
          id: string;
          isrc: string | null;
          title: string;
          version_label: string | null;
        };
        ComputedFields: never;
        Insert: {
          artist: string;
          created_at?: string;
          created_by?: string | null;
          duration_ms?: number | null;
          fingerprint?: string | null;
          id?: string;
          isrc?: string | null;
          title: string;
          version_label?: string | null;
        };
        Update: {
          artist?: string;
          created_at?: string;
          created_by?: string | null;
          duration_ms?: number | null;
          fingerprint?: string | null;
          id?: string;
          isrc?: string | null;
          title?: string;
          version_label?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      recording_dance_scores: {
        Row: {
          dance_slug: string;
          recording_id: string;
          share: number | null;
          verified: boolean | null;
          votes: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'dance_votes_dance_slug_fkey';
            columns: ['dance_slug'];
            isOneToOne: false;
            referencedRelation: 'dances';
            referencedColumns: ['slug'];
          },
          {
            foreignKeyName: 'dance_votes_recording_id_fkey';
            columns: ['recording_id'];
            isOneToOne: false;
            referencedRelation: 'recordings';
            referencedColumns: ['id'];
          },
        ];
      };
      recording_tempo_summary: {
        Row: {
          measurement_count: number | null;
          median_bpm: number | null;
          meter: Database['public']['Enums']['meter_type'] | null;
          recording_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'measurements_recording_id_fkey';
            columns: ['recording_id'];
            isOneToOne: false;
            referencedRelation: 'recordings';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      search_recordings: {
        Args: { max?: number; q: string };
        Returns: {
          artist: string;
          created_at: string;
          created_by: string | null;
          duration_ms: number | null;
          fingerprint: string | null;
          id: string;
          isrc: string | null;
          title: string;
          version_label: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'recordings';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      upsert_recording: {
        Args: { p_artist: string; p_isrc?: string; p_title: string; p_version_label?: string };
        Returns: string;
      };
      verification_thresholds: {
        Args: Record<PropertyKey, never>;
        Returns: Record<string, unknown>;
      };
    };
    Enums: {
      dance_category: 'standard' | 'latin' | 'social';
      measurement_source: 'device' | 'tap' | 'import';
      meter_type: 'triple' | 'duple';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      dance_category: ['standard', 'latin', 'social'],
      measurement_source: ['device', 'tap', 'import'],
      meter_type: ['triple', 'duple'],
    },
  },
} as const;
