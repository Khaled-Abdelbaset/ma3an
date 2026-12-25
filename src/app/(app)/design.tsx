import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  ProgressRing,
  ScreenHeader,
  Skeleton,
  AppText,
  TextField,
} from '@/components/ui';
import { Colors, Spacing, type ThemeColors } from '@/constants/theme';
import { useBrandFonts } from '@/hooks/use-brand-fonts';
import { runSelfTest } from '@/features/crypto/self-test';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Internal design-system preview. Open it by hand (route /design); no production
 * screen links to it. It follows the phone's light/dark setting, and shows the color
 * swatches for both modes at once.
 */
export default function DesignPreview() {
  const fontsReady = useBrandFonts();
  const router = useRouter();
  const theme = useTheme();
  const scheme = useColorScheme();
  const [chip, setChip] = useState('الكل');
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [banner, setBanner] = useState(true);
  const [cryptoResult, setCryptoResult] = useState<string | null>(null);

  if (!fontsReady) return null;

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title="نظام التصميم"
          subtitle={scheme === 'dark' ? 'الوضع الداكن' : 'الوضع الفاتح'}
          onBack={() => router.back()}
          trailing={<Avatar name="خالد عبد الباسط" />}
        />

        <Section title="الألوان (فاتح / داكن)">
          {(['light', 'dark'] as const).map((mode) => (
            <View key={mode} style={styles.swatches}>
              {(Object.keys(Colors[mode]) as (keyof ThemeColors)[])
                .filter((k) => Colors[mode][k].startsWith('#'))
                .map((k) => (
                  <View key={k} style={styles.swatchItem}>
                    <View
                      style={[
                        styles.swatch,
                        { backgroundColor: Colors[mode][k], borderColor: theme.border },
                      ]}
                    />
                    <AppText variant="caption" color="textSecondary" style={styles.tiny}>
                      {k}
                    </AppText>
                  </View>
                ))}
            </View>
          ))}
        </Section>

        <Section title="الخطوط">
          <AppText variant="display">معًا نبدأ يومنا</AppText>
          <AppText variant="title">عنوان الصفحة ١٢٣</AppText>
          <AppText variant="heading">عنوان فرعي — Heading</AppText>
          <AppText>نص عادي لقراءة أطول: ذكر الله يطمئن القلوب. Body 16</AppText>
          <AppText variant="caption" color="textSecondary">
            نص صغير للتفاصيل والتواريخ
          </AppText>
          <AppText variant="label" color="primaryText">
            LABEL / تسمية
          </AppText>
        </Section>

        <Section title="الأزرار">
          <Button title="ابدأ الآن" onPress={() => {}} icon="check" />
          <Button title="ثانوي" variant="secondary" onPress={() => {}} />
          <Button title="حدود" variant="outline" onPress={() => {}} />
          <Button title="نص فقط" variant="ghost" onPress={() => {}} />
          <Button title="حذف" variant="danger" icon="trash-can-outline" onPress={() => {}} />
          <Button title="معطّل" disabled onPress={() => {}} />
          <Button
            title="اضغط لتجربة التحميل"
            loading={loading}
            fullWidth
            size="lg"
            onPress={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1500);
            }}
          />
        </Section>

        <Section title="الحقول">
          <TextField
            label="الاسم"
            value={name}
            onChangeText={setName}
            placeholder="اكتب اسمك"
            helper="يظهر لأعضاء المساحة"
          />
          <TextField label="كلمة المرور" secureTextEntry defaultValue="secret" />
          <TextField label="البريد" error="صيغة البريد غير صحيحة" defaultValue="abc" />
        </Section>

        <Section title="الشارات">
          <View style={styles.wrap}>
            {['الكل', 'الصباح', 'المذاكرة', 'التسابيح'].map((c) => (
              <Chip key={c} label={c} selected={chip === c} onPress={() => setChip(c)} />
            ))}
          </View>
        </Section>

        <Section title="البطاقات والتقدم">
          <Card>
            <View style={styles.rowCenter}>
              <ProgressRing progress={0.66} accessibilityLabel="٦٦٪ من عادات اليوم">
                <AppText variant="heading">٢/٣</AppText>
              </ProgressRing>
              <View style={styles.flex}>
                <AppText variant="heading">أذكار الصباح</AppText>
                <AppText variant="caption" color="textSecondary">
                  أنت وسارة أنجزتما اليوم
                </AppText>
              </View>
              <View style={styles.rowCenter}>
                <Icon name="fire" size={22} color="streak" />
                <AppText variant="label" color="streak">
                  ١٢
                </AppText>
              </View>
            </View>
          </Card>
          <Card variant="outlined">
            <AppText>بطاقة بحدود</AppText>
          </Card>
          <Card variant="soft" onPress={() => {}} accessibilityLabel="بطاقة قابلة للنقر">
            <AppText>بطاقة ناعمة قابلة للنقر</AppText>
          </Card>
          <View style={styles.wrap}>
            <ProgressRing progress={0} size={48} strokeWidth={6} />
            <ProgressRing progress={0.33} size={48} strokeWidth={6} color={theme.accent} />
            <ProgressRing progress={1} size={48} strokeWidth={6} color={theme.success}>
              <Icon name="check" size={20} color="success" />
            </ProgressRing>
            <ProgressRing progress={0.5} size={120} strokeWidth={12} color={theme.streak}>
              <AppText variant="title">٥٠٪</AppText>
            </ProgressRing>
          </View>
        </Section>

        <Section title="الأفاتار">
          <View style={styles.wrap}>
            {['خالد', 'سارة أحمد', 'Omar', 'نور', 'ياسر', 'هدى'].map((n) => (
              <Avatar key={n} name={n} />
            ))}
          </View>
        </Section>

        <Section title="الرسائل">
          {banner ? (
            <Banner
              tone="info"
              message="تمت دعوة سارة إلى المساحة"
              onDismiss={() => setBanner(false)}
            />
          ) : null}
          <Banner tone="success" message="تم الحفظ" />
          <Banner
            tone="warning"
            message="أنت بلا اتصال الآن. نعرض لك آخر ما حفظناه، وسنحدّثه عند عودة الإنترنت"
          />
          <Banner tone="warning" message="سلسلتك ستنقطع اليوم" />
          <Banner tone="error" message="تعذّر الاتصال، حاول مجددًا" />
        </Section>

        <Section title="Crypto self-test">
          <Button title="Run" onPress={() => void runSelfTest().then(setCryptoResult)} />
          {cryptoResult ? <AppText selectable>{cryptoResult}</AppText> : null}
        </Section>

        <Section title="التحميل">
          <Card>
            <View style={styles.rowCenter}>
              <Skeleton width={44} height={44} radius={22} />
              <View style={styles.flex}>
                <Skeleton width="60%" />
                <Skeleton width="40%" height={12} style={{ marginTop: Spacing.two }} />
              </View>
            </View>
          </Card>
        </Section>

        <Section title="حالة فارغة">
          <EmptyState
            icon="weather-sunset-up"
            title="لا توجد عادات بعد"
            message="ابدأ بعادة صغيرة مثل أذكار الصباح، وادعُ من تحب ليشاركك."
            actionLabel="أضف عادة"
            onAction={() => {}}
          />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" color="primaryText">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four, paddingBottom: Spacing.six },
  section: { gap: Spacing.three },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, alignItems: 'center' },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  swatchItem: { width: 56, alignItems: 'center' },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 1 },
  tiny: { fontSize: 9, lineHeight: 12, textAlign: 'center' },
});
