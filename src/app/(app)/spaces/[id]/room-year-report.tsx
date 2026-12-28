import { useLocalSearchParams } from 'expo-router';

import { ReportScreen } from '@/features/yearend/report/components/report-screen';
import { useYearReport } from '@/features/yearend/report/source';

export default function RoomYearReportRoute() {
  const { id, year } = useLocalSearchParams<{ id: string; year?: string }>();
  const report = useYearReport(id, Number(year) || new Date().getFullYear());
  return <ReportScreen report={report} />;
}
