import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { requestReminderSync } from '@/features/reminders/sync';
import { toLocalDateString } from '@/lib/date';

import { getTodayCounts, type Habit } from './api';
import { quickEditDraft, type QuickEdit } from './quick-edit';
import { quickEditMutationOptions } from './quick-edit-mutation';
import { targetLoweringImpact, type TargetImpact } from './target-impact';

/**
 * Quick edits from the habit sheet (#43): section, reminder, repeat days and a counter's goal,
 * saved through the habits API as one mutation each. `error` holds the translated message of
 * the last failed save; the sheet and the row are already back to the server's values then.
 */
export function useHabitQuickEdit(spaceId: string) {
  const userId = useSession().session?.user.id;
  const client = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation(quickEditMutationOptions({ client, userId: userId ?? '', spaceId }));
  const { mutateAsync } = mutation;

  const save = useCallback(
    async (habit: Habit, edit: QuickEdit): Promise<boolean> => {
      if (!userId) return false;
      setError(null);
      const today = toLocalDateString();
      // Picking the value it already has (the same time, the same section) saves nothing.
      if (!quickEditDraft(habit, edit, today)) return true;
      try {
        await mutateAsync({ habit, edit, today });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return false;
      }
      // Re-plan this phone's reminders: the time or the days they ring on may have changed.
      if (edit.field === 'reminder' || edit.field === 'days') {
        requestReminderSync({ askAgain: edit.field === 'reminder' && edit.remindAt !== null });
      }
      return true;
    },
    [userId, mutateAsync],
  );

  /**
   * F10: a lower goal caps today's counts for good, so the sheet asks first. Reads every
   * member's count from the server (like the form), not the cached copy. Null when reading fails
   * (`error` says why).
   */
  const goalImpact = useCallback(
    async (habit: Habit, target: number): Promise<TargetImpact | null> => {
      if (target >= habit.target) return { warn: false };
      const counts = await getTodayCounts(habit.id, toLocalDateString());
      if (counts.data === null) {
        setError(counts.error);
        return null;
      }
      return targetLoweringImpact(habit.target, target, counts.data);
    },
    [],
  );

  return {
    save,
    goalImpact,
    saving: mutation.isPending,
    error,
    clearError: () => setError(null),
  };
}
