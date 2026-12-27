/** "Pick another day": this month only, and the other is told. No agreement needed. */
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText, BottomSheet, Button } from '@/components/ui';
import { CalendarMonth } from '@/components/ui/calendar-month';
import { Spacing } from '@/constants/theme';
import { addDays } from '@/features/dates/logic';
import { useTranslation } from '@/i18n';
import type { Month } from '@/lib/calendar';

const monthOf = (day: string): Month => ({
  year: Number(day.slice(0, 4)),
  month: Number(day.slice(5, 7)),
});

export function DayPickerSheet({
  visible,
  selected,
  today,
  title,
  confirm,
  busy,
  onPick,
  onDismiss,
}: {
  visible: boolean;
  selected: string;
  today: string;
  title: string;
  confirm: string;
  busy?: boolean;
  onPick: (day: string) => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const [day, setDay] = useState<string | null>(null);
  const [shown, setShown] = useState<Month | null>(null);
  const [jumping, setJumping] = useState(false);
  const picked = day ?? (selected < today ? today : selected);
  return (
    <BottomSheet visible={visible} onDismiss={onDismiss} accessibilityLabel={title} dragFromHandle>
      <AppText variant="heading" style={styles.center}>
        {title}
      </AppText>
      <CalendarMonth
        selected={picked}
        today={today}
        min={today}
        max={addDays(today, 62)}
        onSelect={setDay}
        shown={shown ?? monthOf(picked)}
        onShow={setShown}
        jumping={jumping}
        onJumping={setJumping}
      />
      <Button title={confirm} size="lg" loading={busy} onPress={() => onPick(picked)} />
      <Button title={t('common.cancel')} variant="ghost" onPress={onDismiss} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center', marginBottom: Spacing.two } });
