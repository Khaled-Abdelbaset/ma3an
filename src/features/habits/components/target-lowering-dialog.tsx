import { Dialog } from '@/components/ui';
import { useTranslation } from '@/i18n/use-translation';

import type { TargetImpact } from '../target-impact';

type Props = {
  /** The decision from `targetLoweringImpact`; the dialog shows only when it warns. */
  impact: TargetImpact | null;
  busy?: boolean;
  /** "Keep my target": back to the form, nothing saved. */
  onKeep: () => void;
  /** "Lower it anyway": save, today's counts get capped. */
  onLower: () => void;
};

/** F10: asks before a lower goal cuts today's progress, which a later raise cannot bring back. */
export function TargetLoweringDialog({ impact, busy, onKeep, onLower }: Props) {
  const { t, formatNumber } = useTranslation();
  const shown = impact?.warn ? impact : null;
  const values = shown
    ? {
        from: formatNumber(shown.highest),
        to: formatNumber(shown.newTarget),
        count: formatNumber(shown.cutCount),
      }
    : undefined;
  return (
    <Dialog
      visible={!!shown}
      title={t('targetWarn.title')}
      message={shown ? t(shown.cutCount > 1 ? 'targetWarn.many' : 'targetWarn.one', values) : ''}
      onDismiss={onKeep}
      actions={[
        { label: t('targetWarn.keep'), onPress: onKeep },
        { label: t('targetWarn.lower'), variant: 'danger', loading: busy, onPress: onLower },
      ]}
    />
  );
}
