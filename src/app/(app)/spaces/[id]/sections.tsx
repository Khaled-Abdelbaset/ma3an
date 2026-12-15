import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { START_ALIGN } from '@/lib/rtl';
import {
  addSection,
  countHabits,
  deleteSection,
  listSections,
  renameSection,
  reorderSection,
  type Section,
} from '@/features/sections/api';
import { canDeleteSection, moveTargets, sectionLabel } from '@/features/sections/logic';

/** F18: manage a space's sections. Open with `router.push('/spaces/<id>/sections')`. */
export default function SectionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const [sections, setSections] = useState<Section[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState<{ section: Section; habits: number } | null>(null);

  const reload = useCallback(async () => {
    const result = await listSections(id);
    if (result.error) setError(result.error);
    else setSections(result.data);
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    reload();
  }, [reload]);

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
    if (counted.data === 0) {
      Alert.alert(
        t('sections.deleteTitle'),
        t('sections.deleteConfirm', { title: sectionLabel(section.title) }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('common.delete'),
            style: 'destructive',
            onPress: () =>
              run(() => deleteSection(sections, section.id, { type: 'delete-habits' })),
          },
        ],
      );
    } else {
      setDeleting({ section, habits: counted.data });
    }
  }

  async function confirmDelete(mode: Parameters<typeof deleteSection>[2]) {
    if (!sections || !deleting) return;
    const { section } = deleting;
    if (await run(() => deleteSection(sections, section.id, mode))) setDeleting(null);
  }

  const inputStyle = [
    styles.input,
    { color: theme.text, backgroundColor: theme.backgroundElement },
  ];

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: t('sections.title') }} />
      {!sections ? (
        <ThemedView style={styles.center}>
          {error ? <ThemedText>{error}</ThemedText> : <ActivityIndicator />}
        </ThemedView>
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {error ? (
            <ThemedText accessibilityRole="alert" style={styles.error}>
              {error}
            </ThemedText>
          ) : null}

          {sections.map((section, index) => (
            <ThemedView
              key={section.id}
              style={[styles.card, { backgroundColor: theme.backgroundElement }]}
            >
              {editing?.id === section.id ? (
                <ThemedView style={styles.row}>
                  <TextInput
                    accessibilityLabel={t('sections.name')}
                    value={editing.title}
                    onChangeText={(title) => setEditing({ id: section.id, title })}
                    maxLength={60}
                    autoFocus
                    style={[inputStyle, styles.grow]}
                  />
                  <Pressable accessibilityRole="button" disabled={busy} onPress={saveRename}>
                    <ThemedText type="linkPrimary">{t('common.save')}</ThemedText>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => setEditing(null)}>
                    <ThemedText themeColor="textSecondary">{t('common.cancel')}</ThemedText>
                  </Pressable>
                </ThemedView>
              ) : (
                <ThemedView style={styles.row}>
                  <ThemedText type="smallBold" style={styles.grow}>
                    {`${formatNumber(index + 1)}. ${sectionLabel(section.title)}`}
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('sections.moveUp')}
                    disabled={busy || index === 0}
                    onPress={() => move(section, -1)}
                    style={index === 0 ? styles.disabled : undefined}
                  >
                    <ThemedText>▲</ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('sections.moveDown')}
                    disabled={busy || index === sections.length - 1}
                    onPress={() => move(section, 1)}
                    style={index === sections.length - 1 ? styles.disabled : undefined}
                  >
                    <ThemedText>▼</ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setEditing({ id: section.id, title: section.title })}
                  >
                    <ThemedText type="linkPrimary">{t('common.edit')}</ThemedText>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => askDelete(section)}>
                    <ThemedText style={styles.error}>{t('common.delete')}</ThemedText>
                  </Pressable>
                </ThemedView>
              )}

              {deleting?.section.id === section.id ? (
                <ThemedView style={styles.group}>
                  <ThemedText type="small">
                    {t('sections.habitsIn', { count: deleting.habits })}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('sections.moveTo')}
                  </ThemedText>
                  <ThemedView style={styles.chips}>
                    {moveTargets(sections, section.id).map((target) => (
                      <Pressable
                        key={target.id}
                        accessibilityRole="button"
                        disabled={busy}
                        onPress={() => confirmDelete({ type: 'move', targetId: target.id })}
                        style={[styles.chip, { backgroundColor: theme.background }]}
                      >
                        <ThemedText type="small">{sectionLabel(target.title)}</ThemedText>
                      </Pressable>
                    ))}
                  </ThemedView>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() =>
                      Alert.alert(
                        t('sections.deleteHabitsTitle'),
                        t('sections.deleteHabitsConfirm'),
                        [
                          { text: t('common.cancel'), style: 'cancel' },
                          {
                            text: t('common.delete'),
                            style: 'destructive',
                            onPress: () => confirmDelete({ type: 'delete-habits' }),
                          },
                        ],
                      )
                    }
                  >
                    <ThemedText style={styles.error}>{t('sections.deleteWithHabits')}</ThemedText>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => setDeleting(null)}>
                    <ThemedText themeColor="textSecondary">{t('common.cancel')}</ThemedText>
                  </Pressable>
                </ThemedView>
              ) : null}
            </ThemedView>
          ))}

          <ThemedView style={styles.group}>
            <ThemedText type="small">{t('sections.newLabel')}</ThemedText>
            <ThemedView style={styles.row}>
              <TextInput
                accessibilityLabel={t('sections.newName')}
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder={t('sections.placeholder')}
                placeholderTextColor={theme.textSecondary}
                maxLength={60}
                style={[inputStyle, styles.grow]}
              />
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={add}
                style={[styles.button, busy ? styles.disabled : null]}
              >
                <ThemedText style={styles.buttonText}>{t('common.add')}</ThemedText>
              </Pressable>
            </ThemedView>
          </ThemedView>
        </ScrollView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  content: { padding: Spacing.three, gap: Spacing.three },
  card: { borderRadius: 12, padding: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  grow: { flex: 1 },
  group: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 20, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  input: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
    textAlign: START_ALIGN,
  },
  error: { color: '#d93025', fontSize: 14 },
  button: {
    backgroundColor: '#3c87f7',
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  buttonText: { color: '#ffffff', fontWeight: 700 },
  disabled: { opacity: 0.4 },
});
