import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format';

import { addHabit, deleteHabit, listSections, updateHabit, type Habit } from '../api';
import { HABIT_PRESETS } from '../presets';
import {
  hasErrors,
  normalizeDigits,
  validateHabit,
  type HabitErrors,
  type HabitKind,
} from '../validation';

type Props = {
  spaceId: string;
  /** Pass an existing habit to edit it (F10); leave out to add one (F9). */
  habit?: Habit;
  /** Section for a new habit; defaults to the space's first section. */
  sectionId?: string;
  onDone: () => void;
};

/** Shown while typing: digits as Arabic-Indic (٣٣), accepted back as either kind. */
function displayTarget(text: string): string {
  const clean = normalizeDigits(text);
  return /^\d+$/.test(clean) ? formatNumber(Number(clean)) : text;
}

export function HabitForm({ spaceId, habit, sectionId, onDone }: Props) {
  const theme = useTheme();
  const editing = !!habit;
  const [title, setTitle] = useState(habit?.title ?? '');
  const [kind, setKind] = useState<HabitKind>((habit?.kind as HabitKind) ?? 'check');
  const [targetText, setTargetText] = useState(
    habit && habit.kind === 'counter' ? displayTarget(String(habit.target)) : '',
  );
  const [errors, setErrors] = useState<HabitErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sections, setSections] = useState<{ id: string; title: string }[]>([]);
  const [pickedSection, setPickedSection] = useState<string | undefined>(
    habit?.section_id ?? sectionId,
  );

  useEffect(() => {
    let active = true;
    listSections(spaceId).then((result) => {
      if (active && result.error === null) setSections(result.data);
    });
    return () => {
      active = false;
    };
  }, [spaceId]);

  async function save() {
    const draft = { title, kind, targetText };
    const found = validateHabit(draft);
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;

    setBusy(true);
    const result = habit
      ? await updateHabit(
          habit.id,
          draft,
          pickedSection !== habit.section_id ? pickedSection : undefined,
        )
      : await addHabit(spaceId, draft, pickedSection);
    setBusy(false);
    if (result.error) setFormError(result.error);
    else onDone();
  }

  function confirmDelete() {
    if (!habit) return;
    Alert.alert(
      'حذف العادة',
      'سيتم حذف العادة وكل سجلّها لدى جميع أعضاء المساحة، ولا يمكن التراجع. هل تريد المتابعة؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            const { error } = await deleteHabit(habit.id);
            setBusy(false);
            if (error) setFormError(error);
            else onDone();
          },
        },
      ],
    );
  }

  const inputStyle = [
    styles.input,
    { color: theme.text, backgroundColor: theme.backgroundElement },
  ];

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText type="subtitle">{editing ? 'تعديل العادة' : 'عادة جديدة'}</ThemedText>

          {!editing ? (
            <ThemedView style={styles.group}>
              <ThemedText type="small">اختر من القائمة</ThemedText>
              <ThemedView style={styles.chips}>
                {HABIT_PRESETS.map((preset) => (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setTitle(preset.title);
                      setKind('counter');
                      setTargetText(formatNumber(preset.target));
                      setErrors({});
                    }}
                    style={[styles.chip, { backgroundColor: theme.backgroundElement }]}
                  >
                    <ThemedText type="small">
                      {preset.title} · {formatNumber(preset.target)}
                    </ThemedText>
                  </Pressable>
                ))}
              </ThemedView>
            </ThemedView>
          ) : null}

          <ThemedView style={styles.group}>
            <ThemedText type="small">اسم العادة</ThemedText>
            <TextInput
              accessibilityLabel="اسم العادة"
              value={title}
              onChangeText={setTitle}
              placeholder="مثال: أذكار الصباح"
              placeholderTextColor={theme.textSecondary}
              maxLength={100}
              style={[inputStyle, errors.title ? styles.inputError : null]}
            />
            {errors.title ? <ThemedText style={styles.error}>{errors.title}</ThemedText> : null}
          </ThemedView>

          <ThemedView style={styles.group}>
            <ThemedText type="small">النوع</ThemedText>
            <ThemedView style={styles.row}>
              {(
                [
                  ['check', 'تأشير (مرة واحدة)'],
                  ['counter', 'عدّاد (مسبحة)'],
                ] as const
              ).map(([value, label]) => (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: kind === value }}
                  onPress={() => setKind(value)}
                  style={[
                    styles.kindOption,
                    { backgroundColor: kind === value ? '#3c87f7' : theme.backgroundElement },
                  ]}
                >
                  <ThemedText
                    type="smallBold"
                    style={kind === value ? styles.selectedText : undefined}
                  >
                    {label}
                  </ThemedText>
                </Pressable>
              ))}
            </ThemedView>
          </ThemedView>

          {kind === 'counter' ? (
            <ThemedView style={styles.group}>
              <ThemedText type="small">الهدف اليومي (من ٢ إلى ١٠٠٬٠٠٠)</ThemedText>
              <TextInput
                accessibilityLabel="الهدف اليومي"
                value={targetText}
                onChangeText={(text) => setTargetText(displayTarget(text))}
                keyboardType="number-pad"
                placeholder={formatNumber(33)}
                placeholderTextColor={theme.textSecondary}
                style={[inputStyle, errors.target ? styles.inputError : null]}
              />
              {errors.target ? <ThemedText style={styles.error}>{errors.target}</ThemedText> : null}
              {editing ? (
                <ThemedText type="small" themeColor="textSecondary">
                  إذا خفّضت الهدف، يُقصّ عدّ اليوم ليصبح ضمن الهدف الجديد.
                </ThemedText>
              ) : null}
            </ThemedView>
          ) : null}

          {sections.length > 1 ? (
            <ThemedView style={styles.group}>
              <ThemedText type="small">القسم</ThemedText>
              <ThemedView style={styles.chips}>
                {sections.map((s) => {
                  const selected = (pickedSection ?? sections[0].id) === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => setPickedSection(s.id)}
                      style={[
                        styles.chip,
                        { backgroundColor: selected ? '#3c87f7' : theme.backgroundElement },
                      ]}
                    >
                      <ThemedText type="small" style={selected ? styles.selectedText : undefined}>
                        {s.title}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </ThemedView>
            </ThemedView>
          ) : null}

          {formError ? <ThemedText style={styles.error}>{formError}</ThemedText> : null}

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={save}
            style={[styles.button, busy ? styles.disabled : null]}
          >
            {busy ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <ThemedText style={styles.selectedText}>{editing ? 'حفظ' : 'إضافة'}</ThemedText>
            )}
          </Pressable>

          {editing ? (
            <Pressable accessibilityRole="button" disabled={busy} onPress={confirmDelete}>
              <ThemedText style={[styles.error, styles.deleteText]}>حذف العادة</ThemedText>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.three },
  group: { gap: Spacing.one },
  row: { flexDirection: 'row', gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 20, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  kindOption: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
    textAlign: 'right',
  },
  inputError: { borderWidth: 1, borderColor: '#d93025' },
  error: { color: '#d93025', fontSize: 14 },
  deleteText: { textAlign: 'center', fontWeight: 700 },
  button: {
    backgroundColor: '#3c87f7',
    borderRadius: 12,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: { opacity: 0.6 },
  selectedText: { color: '#ffffff', fontWeight: 700 },
});
