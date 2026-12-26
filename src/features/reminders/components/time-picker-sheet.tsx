import { DateTimeSheet } from '@/components/ui/date-time-sheet';
import { useTranslation } from '@/i18n/use-translation';

import { DEFAULT_REMINDER, parseRemindAt, toRemindAt, type ReminderTime } from '../time';

type Props = {
  visible: boolean;
  /** The current reminder; null opens the sheet on the default time. */
  value: ReminderTime | null;
  /** Called with the chosen time, or null for "no reminder". */
  onChange: (value: ReminderTime | null) => void;
  onDismiss: () => void;
  /** Heading of the sheet; the reminder title by default. */
  title?: string;
  /** Show the "no reminder" button. Off when a time is required (quiet hours). */
  allowNone?: boolean;
};

/** A time of day for a reminder or quiet hours (R13), on the app's own picker (V6-4). */
export function TimePickerSheet({
  visible,
  value,
  onChange,
  onDismiss,
  title,
  allowNone = true,
}: Props) {
  const { t } = useTranslation();
  return (
    <DateTimeSheet
      visible={visible}
      mode="time"
      time={toRemindAt(value)?.slice(0, 5)}
      fallbackTime={toRemindAt(DEFAULT_REMINDER)!}
      timeOptional={allowNone}
      noTimeLabel={t('formR13.timeNone')}
      title={title ?? t('formR13.timeTitle')}
      onDone={({ time }) => onChange(parseRemindAt(time))}
      onDismiss={onDismiss}
    />
  );
}
