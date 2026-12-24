import { useState } from 'react';

import { AppText, BottomSheet, Button, TextField } from '@/components/ui';
import { useTranslation } from '@/i18n/use-translation';

import { addSection, type Section } from '../api';
import { SECTION_TITLE_MAX, validateSectionTitle } from '../logic';

type Props = {
  visible: boolean;
  spaceId: string;
  onDismiss: () => void;
  /** Called with the new section, so the caller can pick it and stay where it was. */
  onAdded: (section: Section) => void;
};

/** A small popup with one field: adds a section without leaving the habit form (R13). */
export function AddSectionSheet({ visible, spaceId, onDismiss, onAdded }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName('');
      setError(null);
    }
  }

  async function submit() {
    const invalid = validateSectionTitle(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    const result = await addSection(spaceId, name);
    setBusy(false);
    if (result.error !== null) {
      setError(result.error);
      return;
    }
    onAdded(result.data);
    onDismiss();
  }

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      accessibilityLabel={t('formR13.sectionAdd')}
      keepOnSwipe={busy}
    >
      <AppText variant="heading" accessibilityRole="header">
        {t('formR13.sectionAdd')}
      </AppText>
      <TextField
        label={t('sections.name')}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        maxLength={SECTION_TITLE_MAX}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={submit}
        error={error ?? undefined}
        helper={t('formR13.sectionAddHint')}
      />
      <Button
        title={t('common.add')}
        icon="plus"
        size="lg"
        fullWidth
        loading={busy}
        onPress={submit}
      />
    </BottomSheet>
  );
}
