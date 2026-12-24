import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
// By its own path: the package's index would put all five weights in the app.
import { Lemonada_500Medium } from '@expo-google-fonts/lemonada/500Medium';

/** Loads the brand font and the Room title's font. Returns true once all are ready. */
export function useBrandFonts(): boolean {
  const [loaded, error] = useFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
    Lemonada_500Medium,
  });
  // If loading fails we still render with the system font rather than blocking the app.
  return loaded || !!error;
}
