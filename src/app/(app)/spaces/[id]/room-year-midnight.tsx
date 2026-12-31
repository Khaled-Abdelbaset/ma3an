import { useLocalSearchParams } from 'expo-router';

import { ReportGate } from '@/features/yearend/components/report-gate';
import { MidnightScreen } from '@/features/yearend/report/components/midnight-screen';
import { markMidnightSeen } from '@/features/yearend/midnight-seen';
import { useYearReport } from '@/features/yearend/report/source';
import { useYearEnd } from '@/features/yearend/use-yearend';

/** `?preview=10` counts down ten seconds instead of waiting for the real midnight. */
export default function RoomYearMidnightRoute() {
  const { id, year, preview } = useLocalSearchParams<{
    id: string;
    year?: string;
    preview?: string;
  }>();
  const newest = useYearEnd(id).window?.year;
  const report = useYearReport(id, Number(year) || newest || new Date().getFullYear());
  return (
    <ReportGate report={report}>
      <MidnightScreen
        report={report}
        midnightAt={report.midnightAt}
        previewSeconds={Number(preview) || undefined}
        onCome={preview ? undefined : () => void markMidnightSeen(id, report.year)}
      />
    </ReportGate>
  );
}
