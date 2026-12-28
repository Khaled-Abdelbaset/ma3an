// Generated from the Supabase project schema (public). Regenerate after every migration.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      board_strokes: {
        Row: {
          sealed: string | null;
          epoch: number | null;
          author_id: string;
          color: number;
          rgb: number | null;
          saved_at: string | null;
          size: number | null;
          tool: string;
          created_at: string;
          erased_at: string | null;
          id: string;
          points: number[] | null;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          sealed?: string | null;
          epoch?: number | null;
          author_id: string;
          color: number;
          rgb?: number | null;
          saved_at?: string | null;
          size?: number | null;
          tool?: string;
          created_at?: string;
          erased_at?: string | null;
          id: string;
          points?: number[] | null;
          space_id: string;
        };
        Update: {
          sealed?: string | null;
          epoch?: number | null;
          author_id?: string;
          color?: number;
          rgb?: number | null;
          saved_at?: string | null;
          size?: number | null;
          tool?: string;
          created_at?: string;
          erased_at?: string | null;
          id?: string;
          points?: number[] | null;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'board_strokes_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      checkins: {
        Row: {
          completed_at: string | null;
          count: number;
          day: string;
          habit_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          count?: number;
          day: string;
          habit_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          count?: number;
          day?: string;
          habit_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'checkins_habit_id_fkey';
            columns: ['habit_id'];
            isOneToOne: false;
            referencedRelation: 'habits';
            referencedColumns: ['id'];
          },
        ];
      };
      consent_log: {
        Row: {
          changed_at: string;
          flag: string;
          id: number;
          user_id: string;
          value: boolean;
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string;
          flag: string;
          id?: number;
          user_id: string;
          value: boolean;
        };
        Update: {
          changed_at?: string;
          flag?: string;
          id?: number;
          user_id?: string;
          value?: boolean;
        };
        Relationships: [];
      };
      habits: {
        Row: {
          created_at: string;
          created_by: string | null;
          days: number;
          days_from: string | null;
          id: string;
          kind: string;
          position: number;
          remind_at: string | null;
          section_id: string;
          space_id: string;
          target: number;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          days?: number;
          days_from?: string | null;
          id?: string;
          kind: string;
          position?: number;
          remind_at?: string | null;
          section_id: string;
          space_id: string;
          target?: number;
          title: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          days?: number;
          days_from?: string | null;
          id?: string;
          kind?: string;
          position?: number;
          remind_at?: string | null;
          section_id?: string;
          space_id?: string;
          target?: number;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'habits_section_in_space';
            columns: ['space_id', 'section_id'];
            isOneToOne: false;
            referencedRelation: 'sections';
            referencedColumns: ['space_id', 'id'];
          },
          {
            foreignKeyName: 'habits_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      message_push_log: {
        Row: {
          message_id: string;
          sent_at: string;
        };
        ComputedFields: never;
        Insert: {
          message_id: string;
          sent_at?: string;
        };
        Update: {
          message_id?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'message_push_log_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: true;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
        ];
      };
      message_hides: {
        Row: {
          hidden_at: string;
          message_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          hidden_at?: string;
          message_id: string;
          user_id: string;
        };
        Update: {
          hidden_at?: string;
          message_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'message_hides_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          removed_at: string | null;
          expired_at: string | null;
          sealed: string | null;
          sender_key: string | null;
          recipient_key: string | null;
          rev: number;
          resealed_at: string | null;
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          link_preview: Json | null;
          link_preview_at: string | null;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          client_id: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          item_id?: string | null;
          kind?: string;
          link_preview?: Json | null;
          link_preview_at?: string | null;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reply_to?: string | null;
          sender_id: string;
          space_id: string;
        };
        Update: {
          body?: string | null;
          client_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          item_id?: string | null;
          kind?: string;
          link_preview?: Json | null;
          link_preview_at?: string | null;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reply_to?: string | null;
          sender_id?: string;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      nicknames: {
        Row: {
          sealed: string | null;
          epoch: number | null;
          nickname: string | null;
          owner_id: string;
          space_id: string;
          target_user_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          sealed?: string | null;
          epoch?: number | null;
          nickname: string | null;
          owner_id: string;
          space_id: string;
          target_user_id: string;
          updated_at?: string;
        };
        Update: {
          sealed?: string | null;
          epoch?: number | null;
          nickname?: string | null;
          owner_id?: string;
          space_id?: string;
          target_user_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nicknames_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          category: string;
          enabled: boolean;
          id: string;
          space_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          enabled: boolean;
          id?: string;
          space_id?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          category?: string;
          enabled?: boolean;
          id?: string;
          space_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_quiet_hours: {
        Row: {
          enabled: boolean;
          end_minute: number;
          start_minute: number;
          timezone: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          enabled?: boolean;
          end_minute?: number;
          start_minute?: number;
          timezone?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          enabled?: boolean;
          end_minute?: number;
          start_minute?: number;
          timezone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      pack_stickers: {
        Row: {
          format: string;
          label_ar: string;
          label_en: string;
          name: string;
          pack_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          format: string;
          label_ar: string;
          label_en: string;
          name: string;
          pack_id: string;
          position?: number;
        };
        Update: {
          format?: string;
          label_ar?: string;
          label_en?: string;
          name?: string;
          pack_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'pack_stickers_pack_id_fkey';
            columns: ['pack_id'];
            isOneToOne: false;
            referencedRelation: 'sticker_packs';
            referencedColumns: ['id'];
          },
        ];
      };
      profile_consents: {
        Row: {
          mood_sharing: boolean;
          photo_sharing: boolean;
          presence_visible: boolean;
          push_previews: boolean;
          read_receipts: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          mood_sharing?: boolean;
          photo_sharing?: boolean;
          presence_visible?: boolean;
          push_previews?: boolean;
          read_receipts?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          mood_sharing?: boolean;
          photo_sharing?: boolean;
          presence_visible?: boolean;
          push_previews?: boolean;
          read_receipts?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          id: string;
          name?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          app_sound: string;
          language: string;
          room_sound: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_sound?: string;
          language?: string;
          room_sound?: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          app_sound?: string;
          language?: string;
          room_sound?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      pings: {
        Row: {
          client_id: string;
          created_at: string;
          id: string;
          kind: string;
          pushed_at: string | null;
          receiver_id: string;
          sender_id: string;
          space_id: string;
        };
        Insert: {
          client_id: string;
          created_at?: string;
          id?: string;
          kind: string;
          pushed_at?: string | null;
          receiver_id: string;
          sender_id: string;
          space_id: string;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          pushed_at?: string | null;
          receiver_id?: string;
          sender_id?: string;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pings_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      reactions: {
        Row: {
          sealed: string | null;
          epoch: number | null;
          created_at: string;
          emoji: string | null;
          id: string;
          pushed_at: string | null;
          space_id: string;
          target_id: string;
          target_type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          sealed?: string | null;
          epoch?: number | null;
          created_at?: string;
          emoji?: string | null;
          id?: string;
          pushed_at?: string | null;
          space_id: string;
          target_id: string;
          target_type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          sealed?: string | null;
          epoch?: number | null;
          created_at?: string;
          emoji?: string | null;
          id?: string;
          pushed_at?: string | null;
          space_id?: string;
          target_id?: string;
          target_type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reactions_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      room_media: {
        Row: {
          bytes: number;
          created_at: string;
          created_by: string;
          duration_ms: number | null;
          height: number | null;
          id: string;
          kind: string;
          played_at: string | null;
          space_id: string;
          waveform: number[] | null;
          width: number | null;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      memories: {
        Row: {
          author_id: string;
          created_at: string;
          day: string;
          id: string;
          kind: string;
          opens_at: string | null;
          photo_bytes: number | null;
          photo_id: string | null;
          space_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      memory_bodies: {
        Row: {
          epoch: number;
          memory_id: string;
          sealed: string;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'memory_bodies_memory_id_fkey';
            columns: ['memory_id'];
            isOneToOne: true;
            referencedRelation: 'memories';
            referencedColumns: ['id'];
          },
        ];
      };
      room_sounds: {
        Row: {
          file_removed_at: string | null;
          sealed: string | null;
          sender_key: string | null;
          recipient_key: string | null;
          rev: number;
          bytes: number;
          created_at: string;
          created_by: string;
          duration_ms: number;
          format: string;
          icon: string;
          id: string;
          name: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          bytes: number;
          created_at?: string;
          created_by: string;
          duration_ms: number;
          format: string;
          icon: string;
          id: string;
          name: string;
          space_id: string;
        };
        Update: {
          bytes?: number;
          created_at?: string;
          created_by?: string;
          duration_ms?: number;
          format?: string;
          icon?: string;
          id?: string;
          name?: string;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'room_sounds_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      device_keys: {
        Row: {
          delivered_before: string | null;
          created_at: string;
          key_id: string;
          public_key: string;
          replaced_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      message_stars: {
        Row: { created_at: string; message_id: string; space_id: string; user_id: string };
        Insert: { created_at?: string; message_id: string; space_id: string; user_id: string };
        Update: { created_at?: string; message_id?: string; space_id?: string; user_id?: string };
        Relationships: [];
      };
      room_opened: {
        Row: {
          chat_at: string | null;
          scheduled_at: string | null;
          space_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      room_receipts: {
        Row: {
          delivered_at: string | null;
          read_at: string | null;
          space_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          delivered_at?: string | null;
          read_at?: string | null;
          space_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          delivered_at?: string | null;
          read_at?: string | null;
          space_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'room_receipts_space_id_user_id_fkey';
            columns: ['space_id', 'user_id'];
            isOneToOne: true;
            referencedRelation: 'space_members';
            referencedColumns: ['space_id', 'user_id'];
          },
        ];
      };
      room_secrets: {
        Row: {
          sender_key: string | null;
          recipient_key: string | null;
          hidden_by: string[];
          id: string;
          kind: string;
          max_opens: number;
          opens_used: number;
          opened_at: string | null;
          pushed_at: string | null;
          seconds: number | null;
          sender_id: string;
          sent_at: string;
          space_id: string;
          taken_back_at: string | null;
          wiped_at: string | null;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      scheduled_arrivals: {
        Row: {
          removed_at: string | null;
          expired_at: string | null;
          sealed: string | null;
          sender_key: string | null;
          recipient_key: string | null;
          rev: number;
          schedule_id: string | null;
          body: string;
          delivered_at: string;
          hidden_by: string[];
          id: string;
          pushed_at: string | null;
          received_at: string | null;
          seen_at: string | null;
          seen_by: string | null;
          sender_id: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      scheduled_messages: {
        Row: {
          sealed: string | null;
          sender_key: string | null;
          recipient_key: string | null;
          rev: number;
          body: string;
          created_at: string;
          id: string;
          last_sent_at: string | null;
          next_at: string;
          pause_reason: string | null;
          repeat: string;
          send_time: string;
          sender_id: string;
          space_id: string;
          start_date: string;
          status: string;
          timezone: string;
          until_date: string | null;
          updated_at: string;
          weekdays: number[];
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      sections: {
        Row: {
          id: string;
          is_default: boolean;
          position: number;
          space_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          is_default?: boolean;
          position?: number;
          space_id: string;
          title: string;
        };
        Update: {
          id?: string;
          is_default?: boolean;
          position?: number;
          space_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sections_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      space_members: {
        Row: {
          joined_at: string;
          role: string;
          space_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          joined_at?: string;
          role?: string;
          space_id: string;
          user_id: string;
        };
        Update: {
          joined_at?: string;
          role?: string;
          space_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'space_members_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      space_stickers: {
        Row: {
          file_removed_at: string | null;
          sealed: string | null;
          sender_key: string | null;
          recipient_key: string | null;
          rev: number;
          bytes: number;
          created_at: string;
          created_by: string;
          deleted_at: string | null;
          id: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          bytes: number;
          created_at?: string;
          created_by: string;
          deleted_at?: string | null;
          id: string;
          space_id: string;
        };
        Update: {
          bytes?: number;
          created_at?: string;
          created_by?: string;
          deleted_at?: string | null;
          id?: string;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'space_stickers_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      room_key_wraps: {
        Row: {
          space_id: string;
          epoch: number;
          user_id: string;
          sender_id: string;
          sender_key: string;
          recipient_key: string;
          wrapped: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          space_id: string;
          epoch: number;
          user_id: string;
          sender_id: string;
          sender_key: string;
          recipient_key: string;
          wrapped: string;
          created_at: string;
        };
        Update: {
          space_id: string;
          epoch: number;
          user_id: string;
          sender_id: string;
          sender_key: string;
          recipient_key: string;
          wrapped: string;
          created_at: string;
        };
        Relationships: [];
      };
      sit_cycles: {
        Row: {
          created_at: string;
          done_users: string[];
          due_day: string;
          ended_at: string | null;
          id: string;
          moved_at: string | null;
          moved_by: string | null;
          planned_day: string;
          pushed_day: string | null;
          card_id: string | null;
          rev: number;
          space_id: string;
          start_pushed_at: string | null;
          started_at: string | null;
          started_by: string | null;
          turn: string | null;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      sit_items: {
        Row: {
          author_id: string;
          created_at: string;
          cycle_id: string;
          day: string;
          epoch: number;
          id: string;
          later_at: string | null;
          media_bytes: number | null;
          media_id: string | null;
          media_kind: string | null;
          sealed: string;
          settled_at: string | null;
          shared: boolean;
          shown_at: string | null;
          slot: string;
          space_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      sit_promises: {
        Row: {
          created_at: string;
          cycle_id: string;
          done_at: string | null;
          done_by: string | null;
          epoch: number;
          id: string;
          item_id: string | null;
          owner_id: string | null;
          sealed: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      sit_settings: {
        Row: {
          created_at: string;
          day_of_month: number;
          epoch: number;
          sealed: string;
          space_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      special_dates: {
        Row: {
          sealed: string | null;
          epoch: number | null;
          at_time: string | null;
          created_at: string;
          created_by: string | null;
          date: string | null;
          direction: string;
          icon: string;
          id: string;
          reminder_offsets: number[];
          repeat: string;
          show_on_home: boolean;
          space_id: string;
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          sealed?: string | null;
          epoch?: number | null;
          at_time?: string | null;
          created_at?: string;
          created_by?: string | null;
          date: string | null;
          direction?: string;
          icon?: string;
          id?: string;
          reminder_offsets?: number[];
          repeat?: string;
          show_on_home?: boolean;
          space_id: string;
          title: string | null;
          updated_at?: string;
        };
        Update: {
          sealed?: string | null;
          epoch?: number | null;
          at_time?: string | null;
          created_at?: string;
          created_by?: string | null;
          date?: string | null;
          direction?: string;
          icon?: string;
          id?: string;
          reminder_offsets?: number[];
          repeat?: string;
          show_on_home?: boolean;
          space_id?: string;
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      sticker_packs: {
        Row: {
          created_at: string;
          credit: string;
          hidden: boolean;
          id: string;
          position: number;
          title_ar: string;
          title_en: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          credit: string;
          hidden?: boolean;
          id: string;
          position?: number;
          title_ar: string;
          title_en: string;
        };
        Update: {
          created_at?: string;
          credit?: string;
          hidden?: boolean;
          id?: string;
          position?: number;
          title_ar?: string;
          title_en?: string;
        };
        Relationships: [];
      };
      spaces: {
        Row: {
          sealed_from: string | null;
          key_epoch: number;
          key_stale: boolean;
          seal_old_ok: boolean;
          chat_theme: string | null;
          room_name_sealed: string | null;
          room_name_epoch: number | null;
          background_color: string | null;
          background_path: string | null;
          created_at: string;
          id: string;
          invite_code: string | null;
          max_members: number;
          owner_id: string;
          room_name: string | null;
          status_icon: string | null;
          status_text: string | null;
          status_tone: string | null;
          title: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          sealed_from?: string | null;
          key_epoch?: number;
          key_stale?: boolean;
          seal_old_ok?: boolean;
          chat_theme?: string | null;
          room_name_sealed?: string | null;
          room_name_epoch?: number | null;
          background_color?: string | null;
          background_path?: string | null;
          created_at?: string;
          id?: string;
          invite_code?: string | null;
          max_members: number;
          owner_id: string;
          room_name?: string | null;
          status_icon?: string | null;
          status_text?: string | null;
          status_tone?: string | null;
          title: string;
          type: string;
        };
        Update: {
          sealed_from?: string | null;
          key_epoch?: number;
          key_stale?: boolean;
          seal_old_ok?: boolean;
          chat_theme?: string | null;
          room_name_sealed?: string | null;
          room_name_epoch?: number | null;
          background_color?: string | null;
          background_path?: string | null;
          created_at?: string;
          id?: string;
          invite_code?: string | null;
          max_members?: number;
          owner_id?: string;
          room_name?: string | null;
          status_icon?: string | null;
          status_text?: string | null;
          status_tone?: string | null;
          title?: string;
          type?: string;
        };
        Relationships: [];
      };
      statuses: {
        Row: {
          sealed: string | null;
          epoch: number | null;
          client_id: string | null;
          created_at: string;
          day: string;
          emoji: string | null;
          expires_at: string | null;
          id: string;
          label: string | null;
          preset_id: string | null;
          space_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          sealed?: string | null;
          epoch?: number | null;
          client_id?: string | null;
          created_at?: string;
          day?: string;
          emoji?: string | null;
          expires_at?: string | null;
          id?: string;
          label?: string | null;
          preset_id?: string | null;
          space_id: string;
          user_id: string;
        };
        Update: {
          sealed?: string | null;
          epoch?: number | null;
          client_id?: string | null;
          created_at?: string;
          day?: string;
          emoji?: string | null;
          expires_at?: string | null;
          id?: string;
          label?: string | null;
          preset_id?: string | null;
          space_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'statuses_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      yearend_items: {
        Row: {
          author_id: string;
          created_at: string;
          crown: number | null;
          epoch: number;
          file_bytes: number | null;
          file_id: string | null;
          id: string;
          kind: string;
          ref_id: string | null;
          sealed: string;
          slot: number;
          space_id: string;
          updated_at: string;
          year: number;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      yearend_years: {
        Row: {
          created_at: string;
          midnight_at: string;
          opens_at: string;
          reveal_at: string;
          space_id: string;
          time_zone: string;
          year: number;
        };
        ComputedFields: never;
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      delete_yearend_item: { Args: { p_id: string }; Returns: undefined };
      open_yearend: { Args: { p_space: string; p_time_zone: string }; Returns: Json };
      save_yearend_item: {
        Args: {
          p_space: string;
          p_year: number;
          p_id: string;
          p_kind: string;
          p_slot: number;
          p_sealed: string;
          p_epoch: number;
          p_ref?: string;
          p_file_id?: string;
        };
        Returns: Database['public']['Tables']['yearend_items']['Row'];
      };
      set_yearend_crown: { Args: { p_id: string; p_crown: number }; Returns: undefined };
      save_sit_settings: {
        Args: {
          p_space: string;
          p_day_of_month: number;
          p_sealed: string;
          p_epoch: number;
          p_due?: string;
        };
        Returns: Database['public']['Tables']['sit_settings']['Row'];
      };
      open_sit_cycle: {
        Args: {
          p_space: string;
          p_id: string;
          p_due: string;
        };
        Returns: Database['public']['Tables']['sit_cycles']['Row'];
      };
      move_sit_day: {
        Args: {
          p_cycle: string;
          p_day: string;
        };
        Returns: Database['public']['Tables']['sit_cycles']['Row'];
      };
      add_sit_item: {
        Args: {
          p_space: string;
          p_id: string;
          p_slot: string;
          p_day: string;
          p_shared: boolean;
          p_sealed: string;
          p_epoch: number;
          p_media_id?: string | null;
          p_media_kind?: string | null;
        };
        Returns: Database['public']['Tables']['sit_items']['Row'];
      };
      edit_sit_item: {
        Args: {
          p_id: string;
          p_shared: boolean;
          p_sealed: string;
          p_epoch: number;
        };
        Returns: Database['public']['Tables']['sit_items']['Row'];
      };
      delete_sit_item: {
        Args: {
          p_id: string;
        };
        Returns: undefined;
      };
      start_sit: {
        Args: {
          p_cycle: string;
        };
        Returns: Database['public']['Tables']['sit_cycles']['Row'];
      };
      show_sit_card: {
        Args: {
          p_cycle: string;
          p_item: string;
        };
        Returns: Database['public']['Tables']['sit_cycles']['Row'];
      };
      settle_sit_card: {
        Args: {
          p_cycle: string;
          p_item: string;
          p_outcome: string;
          p_promise_id?: string;
          p_owner?: string | null;
          p_sealed?: string;
          p_epoch?: number;
        };
        Returns: Database['public']['Tables']['sit_cycles']['Row'];
      };
      pass_sit_turn: {
        Args: {
          p_cycle: string;
          p_done: boolean;
        };
        Returns: Database['public']['Tables']['sit_cycles']['Row'];
      };
      end_sit: {
        Args: {
          p_cycle: string;
          p_next_id: string;
          p_next_due: string;
        };
        Returns: Database['public']['Tables']['sit_cycles']['Row'];
      };
      set_sit_promise_done: {
        Args: {
          p_id: string;
          p_done: boolean;
        };
        Returns: undefined;
      };
      add_memory: {
        Args: {
          p_space: string;
          p_id: string;
          p_kind: string;
          p_day: string;
          p_sealed: string;
          p_epoch: number;
          p_opens_at?: string;
          p_photo_id?: string;
        };
        Returns: Database['public']['Tables']['memories']['Row'];
      };
      update_memory: {
        Args: {
          p_id: string;
          p_kind: string;
          p_day: string;
          p_sealed: string;
          p_epoch: number;
          p_opens_at?: string;
          p_photo_id?: string;
        };
        Returns: Database['public']['Tables']['memories']['Row'];
      };
      delete_memory: {
        Args: {
          p_id: string;
        };
        Returns: undefined;
      };
      put_room_key_wrap: {
        Args: {
          p_space: string;
          p_epoch: number;
          p_sender_key: string;
          p_recipient_key: string;
          p_wrapped: string;
        };
        Returns: undefined;
      };
      switch_room: {
        Args: {
          p_space: string;
        };
        Returns: string;
      };
      next_room_epoch: {
        Args: {
          p_space: string;
          p_from: number;
        };
        Returns: number;
      };
      draw_stroke_sealed: {
        Args: {
          p_space: string;
          p_id: string;
          p_sealed: string;
          p_epoch: number;
          p_age_ms?: number;
        };
        Returns: Database['public']['Tables']['board_strokes']['Row'];
      };
      set_status_sealed: {
        Args: {
          p_space: string;
          p_client_id: string;
          p_day: string;
          p_sealed: string;
          p_epoch: number;
          p_minutes?: number;
        };
        Returns: Database['public']['Tables']['statuses']['Row'];
      };
      set_reaction_sealed: {
        Args: {
          p_space: string;
          p_target_type: string;
          p_target: string;
          p_sealed?: string;
          p_epoch?: number;
        };
        Returns: undefined;
      };
      set_room_name_sealed: {
        Args: {
          p_space: string;
          p_sealed: string | null;
          p_epoch: number;
        };
        Returns: undefined;
      };
      set_room_nickname_sealed: {
        Args: {
          p_space: string;
          p_target: string;
          p_sealed: string | null;
          p_epoch: number;
        };
        Returns: undefined;
      };
      seal_existing: {
        Args: {
          p_space: string;
          p_table: string;
          p_id: string;
          p_sealed: string;
          p_epoch: number;
        };
        Returns: boolean;
      };
      create_room_sealed: {
        Args: {
          p_space: string;
          p_sealed: string;
          p_has_time: boolean;
          p_proof: string;
        };
        Returns: Database['public']['Tables']['spaces']['Row'];
      };
      check_room_lock_sealed: {
        Args: {
          p_space: string;
          p_proof: string;
        };
        Returns: Json;
      };
      upgrade_room_lock: {
        Args: {
          p_space: string;
          p_date: string;
          p_time: string;
          p_sealed: string;
          p_epoch: number;
          p_proof: string;
        };
        Returns: Json;
      };
      set_room_lock_sealed: {
        Args: {
          p_space: string;
          p_sealed: string;
          p_epoch: number;
          p_has_time: boolean;
          p_proof: string;
          p_current_proof?: string;
          p_current_date?: string;
          p_current_time?: string;
        };
        Returns: Json;
      };
      reset_partner_room_lock_sealed: {
        Args: {
          p_space: string;
          p_sealed: string;
          p_epoch: number;
          p_has_time: boolean;
          p_proof: string;
        };
        Returns: undefined;
      };
      reseal_room_lock: {
        Args: {
          p_space: string;
          p_sealed: string;
          p_epoch: number;
        };
        Returns: undefined;
      };
      send_sealed: {
        Args: {
          p_space: string;
          p_client_id: string;
          p_kind: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
          p_reply_to?: string;
        };
        Returns: Database['public']['Tables']['messages']['Row'];
      };
      send_sealed_media: {
        Args: {
          p_space: string;
          p_id: string;
          p_kind: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
        };
        Returns: Database['public']['Tables']['messages']['Row'];
      };
      edit_sealed_message: {
        Args: {
          p_message: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
          p_rev: number;
        };
        Returns: Database['public']['Tables']['messages']['Row'];
      };
      add_sealed_preview: {
        Args: {
          p_message: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
          p_rev: number;
        };
        Returns: Database['public']['Tables']['messages']['Row'];
      };
      reseal_item: {
        Args: {
          p_table: string;
          p_id: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
          p_rev: number;
        };
        Returns: undefined;
      };
      send_sealed_secret: {
        Args: {
          p_space: string;
          p_id: string;
          p_kind: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
          p_seconds?: number;
        };
        Returns: Database['public']['Tables']['room_secrets']['Row'];
      };
      save_sealed_scheduled: {
        Args: {
          p_id: string;
          p_space: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
          p_date: string;
          p_time: string;
          p_timezone: string;
          p_repeat: string;
          p_weekdays: number[];
          p_until: string | null;
          p_edit: boolean;
          p_rev: number;
        };
        Returns: Database['public']['Tables']['scheduled_messages']['Row'];
      };
      add_sealed_sticker: {
        Args: {
          p_space: string;
          p_id: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
        };
        Returns: Database['public']['Tables']['space_stickers']['Row'];
      };
      add_sealed_room_sound: {
        Args: {
          p_space: string;
          p_id: string;
          p_sealed: string;
          p_sender_key: string;
          p_recipient_key: string;
          p_icon: string;
          p_format: string;
          p_duration_ms: number;
        };
        Returns: Database['public']['Tables']['room_sounds']['Row'];
      };
      publish_device_key: {
        Args: { p_key_id: string; p_public: string };
        Returns: Database['public']['Tables']['device_keys']['Row'];
      };
      close_secret: { Args: { p_secret: string }; Returns: undefined };
      take_back_secret: { Args: { p_secret: string }; Returns: undefined };
      create_scheduled_message: {
        Args: {
          p_body: string;
          p_date: string;
          p_id: string;
          p_repeat?: string;
          p_time: string;
          p_timezone: string;
          p_until?: string;
          p_weekdays?: number[];
          p_space: string;
        };
        Returns: Database['public']['Tables']['scheduled_messages']['Row'];
      };
      send_secret_opens: {
        Args: {
          p_space: string;
          p_id: string;
          p_opens: number;
          p_kind: string;
          p_content: string;
          p_duration_ms?: number;
          p_sender_key?: string;
          p_recipient_key?: string;
        };
        Returns: Database['public']['Tables']['room_secrets']['Row'];
      };
      open_secret: {
        Args: {
          p_open_id: string;
          p_secret: string;
          p_stickers?: boolean;
          p_sealed?: boolean;
          p_opens?: boolean;
        };
        Returns: {
          audio: string | null;
          body: string | null;
          duration_ms: number | null;
          opens_left?: number;
          remaining_ms: number | null;
          sealed?: string | null;
          sender_key?: string | null;
          recipient_key?: string | null;
          seconds: number | null;
          status: string;
        }[];
      };
      send_secret: {
        Args: { p_body: string; p_id: string; p_seconds?: number; p_space: string };
        Returns: Database['public']['Tables']['room_secrets']['Row'];
      };
      send_sticker_secret: {
        Args: { p_id: string; p_item: string; p_seconds?: number; p_space: string };
        Returns: Database['public']['Tables']['room_secrets']['Row'];
      };
      send_voice_secret: {
        Args: { p_audio: string; p_duration_ms: number; p_id: string; p_space: string };
        Returns: Database['public']['Tables']['room_secrets']['Row'];
      };
      update_scheduled_message: {
        Args: {
          p_body: string;
          p_date: string;
          p_id: string;
          p_repeat?: string;
          p_time: string;
          p_timezone: string;
          p_until?: string;
          p_weekdays?: number[];
        };
        Returns: Database['public']['Tables']['scheduled_messages']['Row'];
      };
      set_scheduled_message_paused: {
        Args: { p_id: string; p_paused: boolean };
        Returns: Database['public']['Tables']['scheduled_messages']['Row'];
      };
      delete_scheduled_message: { Args: { p_id: string }; Returns: undefined };
      delete_message_for_me: { Args: { p_message: string }; Returns: undefined };
      draw_stroke: {
        Args: {
          p_age_ms?: number;
          p_color: number;
          p_id: string;
          p_points: number[];
          p_rgb?: number;
          p_size?: number;
          p_space: string;
          p_tool?: string;
        };
        Returns: {
          author_id: string;
          color: number;
          rgb: number | null;
          saved_at: string | null;
          size: number | null;
          tool: string;
          created_at: string;
          erased_at: string | null;
          id: string;
          points: number[] | null;
          space_id: string;
        };
      };
      erase_strokes: {
        Args: { p_ids: string[]; p_space: string };
        Returns: {
          author_id: string;
          color: number;
          rgb: number | null;
          saved_at: string | null;
          size: number | null;
          tool: string;
          created_at: string;
          erased_at: string | null;
          id: string;
          points: number[] | null;
          space_id: string;
        }[];
      };
      unsend_message: {
        Args: { p_message: string };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'messages';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      edit_message: {
        Args: { p_body: string; p_message: string };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'messages';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      add_sticker: {
        Args: { p_id: string; p_space: string };
        Returns: Database['public']['Tables']['space_stickers']['Row'];
      };
      bump_checkin: {
        Args: { p_day: string; p_delta: number; p_habit: string };
        Returns: {
          completed_at: string | null;
          count: number;
          day: string;
          habit_id: string;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'checkins';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_space: {
        Args: { p_name: string; p_type: string };
        Returns: {
          background_color: string | null;
          background_path: string | null;
          created_at: string;
          id: string;
          invite_code: string | null;
          max_members: number;
          owner_id: string;
          status_icon: string | null;
          status_text: string | null;
          room_name: string | null;
          status_tone: string | null;
          title: string;
          type: string;
        };
        SetofOptions: {
          from: '*';
          to: 'spaces';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      job_claim: {
        Args: { p_job: string; p_limit?: number };
        Returns: unknown[];
        SetofOptions: {
          from: '*';
          to: 'job_queue';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      job_complete: { Args: { p_id: string }; Returns: undefined };
      job_fail: { Args: { p_error?: string; p_id: string }; Returns: undefined };
      join_space: {
        Args: { p_code: string };
        Returns: {
          background_color: string | null;
          background_path: string | null;
          created_at: string;
          id: string;
          invite_code: string | null;
          max_members: number;
          owner_id: string;
          status_icon: string | null;
          status_text: string | null;
          room_name: string | null;
          status_tone: string | null;
          title: string;
          type: string;
        };
        SetofOptions: {
          from: '*';
          to: 'spaces';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      leave_space: { Args: { p_space: string }; Returns: undefined };
      mark_voice_played: {
        Args: { p_media: string };
        Returns: undefined;
      };
      mark_room_read: {
        Args: { p_message: string; p_space: string };
        Returns: undefined;
      };
      set_chat_theme: {
        Args: { p_color: string | null; p_space: string };
        Returns: string | null;
      };
      set_room_name: {
        Args: { p_name: string; p_space: string };
        Returns: string;
      };
      mark_scheduled_seen: {
        Args: { p_space: string; p_upto: string };
        Returns: undefined;
      };
      room_unread: {
        Args: { p_space: string };
        Returns: Json;
      };
      mark_rooms_delivered: { Args: Record<PropertyKey, never>; Returns: undefined };
      add_room_sound: {
        Args: {
          p_duration_ms: number;
          p_format: string;
          p_icon: string;
          p_id: string;
          p_name: string;
          p_space: string;
        };
        Returns: Database['public']['Tables']['room_sounds']['Row'];
        SetofOptions: {
          from: '*';
          to: 'room_sounds';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      list_room_sounds: {
        Args: { p_space: string };
        Returns: Database['public']['Tables']['room_sounds']['Row'][];
        SetofOptions: {
          from: '*';
          to: 'room_sounds';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      remove_room_sound: {
        Args: { p_id: string };
        Returns: undefined;
      };
      remove_sticker: {
        Args: { p_id: string };
        Returns: undefined;
      };
      remove_member: {
        Args: { p_space: string; p_user: string };
        Returns: undefined;
      };
      register_push_token: {
        Args: { p_language?: string; p_token: string };
        Returns: undefined;
      };
      renew_invite_code: { Args: { p_space: string }; Returns: string };
      room_lock_state: { Args: { p_space: string }; Returns: Json };
      check_room_lock: {
        Args: { p_date: string; p_space: string; p_time?: string };
        Returns: Json;
      };
      set_room_lock: {
        Args: {
          p_current_date?: string;
          p_current_time?: string;
          p_date: string;
          p_question: string;
          p_space: string;
          p_time?: string;
        };
        Returns: Json;
      };
      request_room_lock_reset: { Args: { p_space: string }; Returns: undefined };
      reset_partner_room_lock: {
        Args: { p_date: string; p_question: string; p_space: string; p_time?: string };
        Returns: undefined;
      };
      create_room: {
        Args: { p_date: string; p_question: string; p_time?: string };
        Returns: Database['public']['Tables']['spaces']['Row'];
      };
      join_room: {
        Args: { p_code: string };
        Returns: Database['public']['Tables']['spaces']['Row'];
      };
      ping_usage: {
        Args: never;
        Returns: Json;
      };
      send_ping: {
        Args: { p_client_id: string; p_kind: string; p_space: string; p_target?: string };
        Returns: {
          client_id: string;
          created_at: string;
          id: string;
          kind: string;
          pushed_at: string | null;
          receiver_id: string;
          sender_id: string;
          space_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'pings';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      confirm_saved: {
        Args: { p_kind: string; p_ids: string[]; p_revs: number[] };
        Returns: number;
      };
      confirm_history_saved: {
        Args: { p_space: string; p_missing: number };
        Returns: undefined;
      };
      clean_old_voice_notes: {
        Args: { p_space: string };
        Returns: number;
      };
      room_storage_usage: {
        Args: { p_space: string };
        Returns: {
          budget_bytes: number;
          old_voice_bytes: number;
          percent: number;
          photo_bytes: number;
          sound_bytes: number;
          sticker_bytes: number;
          voice_bytes: number;
        }[];
      };
      send_media_message: {
        Args: {
          p_duration_ms?: number;
          p_height?: number;
          p_id: string;
          p_kind: string;
          p_space: string;
          p_waveform?: number[];
          p_width?: number;
        };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
      };
      send_sound: {
        Args: { p_client_id: string; p_sound: string; p_space: string };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
      };
      send_message: {
        Args: {
          p_body?: string;
          p_client_id: string;
          p_item?: string;
          p_kind?: string;
          p_space: string;
        };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'messages';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      clear_status: {
        Args: { p_space: string };
        Returns: undefined;
      };
      send_reply: {
        Args: {
          p_body?: string;
          p_client_id: string;
          p_item?: string;
          p_kind?: string;
          p_reply_to: string;
          p_space: string;
        };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'messages';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_link_preview: {
        Args: { p_message: string; p_preview: Json };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          link_preview: Json | null;
          link_preview_at: string | null;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'messages';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_message_pin: {
        Args: { p_message: string; p_pinned: boolean };
        Returns: {
          body: string | null;
          client_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          item_id: string | null;
          kind: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to: string | null;
          sender_id: string;
          space_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'messages';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_reaction: {
        Args: { p_space: string; p_target_type: string; p_target: string; p_emoji?: string };
        Returns: undefined;
      };
      set_message_star: {
        Args: { p_message: string; p_starred: boolean };
        Returns: undefined;
      };
      starred_messages: {
        Args: { p_space: string };
        Returns: Database['public']['Tables']['messages']['Row'][];
      };
      search_messages: {
        Args: {
          p_before_at?: string;
          p_before_id?: string;
          p_query: string;
          p_space: string;
        };
        Returns: Database['public']['Tables']['messages']['Row'][];
      };
      room_statuses: {
        Args: { p_space: string };
        Returns: {
          client_id: string | null;
          created_at: string;
          day: string;
          emoji: string | null;
          expires_at: string | null;
          id: string;
          label: string | null;
          preset_id: string | null;
          space_id: string;
          user_id: string;
        }[];
      };
      set_status: {
        Args: {
          p_client_id: string;
          p_day: string;
          p_emoji?: string;
          p_label?: string;
          p_minutes?: number;
          p_preset?: string;
          p_send?: boolean;
          p_space: string;
        };
        Returns: {
          client_id: string | null;
          created_at: string;
          day: string;
          emoji: string | null;
          expires_at: string | null;
          id: string;
          label: string | null;
          preset_id: string | null;
          space_id: string;
          user_id: string;
        };
      };
      set_consent: {
        Args: { p_flag: string; p_value: boolean };
        Returns: {
          mood_sharing: boolean;
          photo_sharing: boolean;
          presence_visible: boolean;
          push_previews: boolean;
          read_receipts: boolean;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'profile_consents';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_space_nickname: {
        Args: { p_nickname: string; p_space: string; p_target: string };
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DefaultSchema = Database['public'];

export type Tables<T extends keyof DefaultSchema['Tables']> = DefaultSchema['Tables'][T]['Row'];

export type TablesInsert<T extends keyof DefaultSchema['Tables']> =
  DefaultSchema['Tables'][T]['Insert'];

export type TablesUpdate<T extends keyof DefaultSchema['Tables']> =
  DefaultSchema['Tables'][T]['Update'];
