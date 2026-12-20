import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Card,
  Dialog,
  EmptyState,
  FormSection,
  IconButton,
  KeyboardScreen,
  ScreenHeader,
  Skeleton,
  TextField,
  type DialogAction,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import {
  addSection,
  countHabits,
  deleteSection,
  renameSection,
  reorderSection,
  type Section,
} from '@/features/sections/api';
import { useSession } from '@/features/auth/session-provider';
import { useSections } from '@/features/sections/use-sections';
import { invalidateSpaceData } from '@/lib/query/invalidate';
import { canDeleteSection, moveTargets, sectionLabel } from '@/features/sections/logic';

type DeleteDialog = { section: Section; habits: number; step: 'choose' | 'confirm-habits' };

/** F18: manage a space's sections. Open with `router.push('/spaces/<id>/sections')`. */
export default function SectionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t, formatNumber } = useTranslation();
  const queryClient = useQueryClient();
  const myId = useSession().session?.user.id;
  // The same cached list the habit form reads: the screen opens with it, then checks.
  const { sections, error: loadError, reload: refetchSections } = useSections(id);
  const [actionError, setActionError] = useState<string | null>(null);
  const error = actionError ?? (sections ? null : loadError);
  const setError = setActionError;
  const [busy, setBusy] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState<DeleteDialog | null>(null);

  async function reload() {
    await refetchSections();
    if (myId) void invalidateSpaceData(queryClient, myId, id);
  }

  /** Runs a write, then reloads from the server so the list matches what the others see. */
  async function run(action: () => Promise<{ error: string | null }>) {
    setBusy(true);
    setError(null);
    const { error: message } = await action();
    if (message) setError(message);
    await reload();
    setBusy(false);
    return !message;
  }

  async function add() {
    if (await run(async () => addSection(id, newTitle).then((r) => ({ error: r.error })))) {
      setNewTitle('');
    }
  }

  async function saveRename() {
    if (!editing) return;
    const target = editing;
    // Saving the default section's own label unchanged is not a rename: it would turn
    // the default into a section literally called "General".
    const current = sections?.find((s) => s.id === target.id);
    if (current && target.title.trim() === sectionLabel(current)) {
      setEditing(null);
      return;
    }
    if (
      await run(async () =>
        renameSection(target.id, target.title).then((r) => ({ error: r.error })),
      )
    ) {
      setEditing(null);
    }
  }

  async function move(section: Section, direction: -1 | 1) {
    if (!sections) return;
    await run(async () => {
      const result = await reorderSection(sections, section.id, direction);
      return { error: result.error };
    });
  }

  async function askDelete(section: Section) {
    if (!sections) return;
    if (!canDeleteSection(sections.length)) {
      setError(t('sections.err.onlyOne'));
      return;
    }
    const counted = await countHabits(section.id);
    if (counted.error !== null) {
      setError(counted.error);
      return;
    }
    setDeleting({
      section,
      habits: counted.data,
      step: counted.data === 0 ? 'confirm-habits' : 'choose',
    });
  }

  async function confirmDelete(mode: Parameters<typeof deleteSection>[2]) {
    if (!sections || !deleting) return;
    const { section } = deleting;
    // Close either way: on failure the error banner behind the dialog explains what happened.
    await run(() => deleteSection(sections, section.id, mode));
    setDeleting(null);
  }

  function deleteDialog(): {
    title: string;
    message?: string;
    actions: DialogAction[];
  } | null {
    if (!deleting || !sections) return null;
    const { section, habits, step } = deleting;
    const label = sectionLabel(section);
    const cancel: DialogAction = {
      label: t('common.cancel'),
      variant: 'ghost',
      onPress: () => setDeleting(null),
    };
    if (habits === 0) {
      return {
        title: t('sections.deleteTitle'),
        message: t('sections.deleteConfirm', { title: label }),
        actions: [
          {
            label: t('common.delete'),
            variant: 'danger',
            loading: busy,
            onPress: () => confirmDelete({ type: 'delete-habits' }),
          },
          cancel,
        ],
      };
    }
    if (step === 'confirm-habits') {
      return {
        title: t('sections.deleteHabitsTitle'),
        message: t('sections.deleteHabitsConfirm'),
        actions: [
          {
            label: t('common.delete'),
            variant: 'danger',
            loading: busy,
            onPress: () => confirmDelete({ type: 'delete-habits' }),
          },
          { ...cancel, onPress: () => setDeleting({ ...deleting, step: 'choose' }) },
        ],
      };
    }
    return {
      title: t('forms.sections.deleteChoice', { title: label }),
      message: t('sections.habitsIn', { count: habits }),
      actions: [
        ...moveTargets(sections, section.id).map((target): DialogAction => ({
          label: t('forms.sections.moveToTarget', { title: sectionLabel(target) }),
          variant: 'secondary',
          onPress: () => confirmDelete({ type: 'move', targetId: target.id }),
        })),
        {
          label: t('sections.deleteWithHabits'),
          variant: 'danger',
          onPress: () => setDeleting({ ...deleting, step: 'confirm-habits' }),
        },
        cancel,
      ],
    };
  }

  const dialog = deleteDialog();

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <ScreenHeader
          title={t('sections.title')}
          subtitle={t('forms.sections.hint')}
          onBack={() => router.back()}
        />

        {error ? <Banner tone="error" message={error} onDismiss={() => setError(null)} /> : null}

        {!sections ? (
          error ? (
            <Button
              title={t('common.retry')}
              icon="refresh"
              variant="secondary"
              onPress={() => {
                setError(null);
                reload();
              }}
            />
          ) : (
            <View
              style={styles.list}
              accessible
              accessibilityLabel={t('polish.loading')}
              accessibilityLiveRegion="polite"
            >
              <Skeleton height={72} radius={16} />
              <Skeleton height={72} radius={16} />
              <Skeleton height={72} radius={16} />
            </View>
          )
        ) : (
          <>
            {sections.length === 0 ? (
              <EmptyState
                icon="format-list-bulleted"
                title={t('polish.sectionsEmptyTitle')}
                message={t('polish.sectionsEmptyMessage')}
              />
            ) : null}
            <View style={styles.list}>
              {sections.map((section, index) => {
                const label = sectionLabel(section);
                const isEditing = editing?.id === section.id;
                return (
                  <Card key={section.id} style={styles.card}>
                    {isEditing ? (
                      <View style={styles.edit}>
                        <TextField
                          label={t('sections.name')}
                          value={editing.title}
                          onChangeText={(title) => setEditing({ id: section.id, title })}
                          maxLength={60}
                          autoFocus
                          onSubmitEditing={saveRename}
                        />
                        <View style={styles.row}>
                          <Button
                            title={t('common.save')}
                            icon="check"
                            loading={busy}
                            onPress={saveRename}
                          />
                          <Button
                            title={t('common.cancel')}
                            variant="ghost"
                            onPress={() => setEditing(null)}
                          />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.row}>
                        <View style={[styles.number, { backgroundColor: theme.primarySoft }]}>
                          <AppText variant="label" color="primaryText">
                            {formatNumber(index + 1)}
                          </AppText>
                        </View>
                        <AppText variant="bodyStrong" style={styles.grow} numberOfLines={2}>
                          {label}
                        </AppText>
                        <IconButton
                          icon="chevron-up"
                          accessibilityLabel={t('forms.sections.moveUpLabel', { title: label })}
                          disabled={busy || index === 0}
                          onPress={() => move(section, -1)}
                        />
                        <IconButton
                          icon="chevron-down"
                          accessibilityLabel={t('forms.sections.moveDownLabel', { title: label })}
                          disabled={busy || index === sections.length - 1}
                          onPress={() => move(section, 1)}
                        />
                        <IconButton
                          icon="pencil-outline"
                          tone="primary"
                          accessibilityLabel={t('forms.sections.renameLabel', { title: label })}
                          disabled={busy}
                          onPress={() => setEditing({ id: section.id, title: label })}
                        />
                        <IconButton
                          icon="trash-can-outline"
                          tone="danger"
                          accessibilityLabel={t('forms.sections.deleteLabel', { title: label })}
                          disabled={busy}
                          onPress={() => askDelete(section)}
                        />
                      </View>
                    )}
                  </Card>
                );
              })}
            </View>

            <FormSection title={t('forms.sections.add')}>
              <TextField
                label={t('sections.newLabel')}
                accessibilityHint={t('sections.newName')}
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder={t('sections.placeholder')}
                maxLength={60}
                onSubmitEditing={add}
              />
              <Button
                title={t('common.add')}
                icon="plus"
                loading={busy}
                disabled={newTitle.trim() === ''}
                onPress={add}
              />
            </FormSection>
          </>
        )}
      </KeyboardScreen>

      <Dialog
        visible={dialog !== null}
        title={dialog?.title ?? ''}
        message={dialog?.message}
        actions={dialog?.actions ?? []}
        onDismiss={() => setDeleting(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  list: { gap: Spacing.two },
  card: { padding: Spacing.two, paddingStart: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  edit: { gap: Spacing.three, padding: Spacing.one },
  grow: { flex: 1, marginHorizontal: Spacing.one },
  number: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
