import { Dialog, type DialogAction } from '@/components/ui';
import { useTranslation } from '@/i18n';

/** The one choice deleting asks for. "For everyone" only while it can still be done. */
export function DeleteDialog({
  visible,
  everyone,
  onEveryone,
  onForMe,
  onClose,
}: {
  visible: boolean;
  everyone: boolean;
  onEveryone: () => void;
  onForMe: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const actions: DialogAction[] = [
    ...(everyone
      ? [
          {
            label: t('room.unsend'),
            accessibilityLabel: t('room.a11y.deleteEveryone'),
            variant: 'danger' as const,
            onPress: onEveryone,
          },
        ]
      : []),
    {
      label: t('room.deleteForMe'),
      accessibilityLabel: t('room.a11y.deleteForMe'),
      variant: everyone ? 'secondary' : 'danger',
      onPress: onForMe,
    },
    { label: t('common.cancel'), variant: 'ghost', onPress: onClose },
  ];
  return (
    <Dialog visible={visible} title={t('room.deleteTitle')} actions={actions} onDismiss={onClose} />
  );
}
