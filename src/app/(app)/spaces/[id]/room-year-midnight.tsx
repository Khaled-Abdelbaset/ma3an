import { useLocalSearchParams } from 'expo-router';

import { MidnightScreen } from '@/features/yearend/report/components/midnight-screen';
import { useYearReport } from '@/features/yearend/report/source';

/** `?preview=10` counts down ten seconds instead of waiting for the real midnight. */
export default function RoomYearMidnightRoute() {
  const { id, year, preview } = useLocalSearchParams<{
    id: string;
    year?: string;
    preview?: string;
  }>();
  const report = useYearReport(id, Number(year) || new Date().getFullYear());
  return <MidnightScreen report={report} previewSeconds={Number(preview) || undefined} />;
}
