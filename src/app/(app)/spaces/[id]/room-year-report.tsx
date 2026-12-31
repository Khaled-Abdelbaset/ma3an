import { useLocalSearchParams, useRouter } from 'expo-router';

import { ReportGate } from '@/features/yearend/components/report-gate';
import { VideoClip } from '@/features/yearend/components/media-preview';
import { ReportScreen } from '@/features/yearend/report/components/report-screen';
import { useYearReport } from '@/features/yearend/report/source';
import { useYearEnd } from '@/features/yearend/use-yearend';

// A local, so its null check holds inside the callback below.
const Clip = VideoClip;

export default function RoomYearReportRoute() {
  const { id, year } = useLocalSearchParams<{ id: string; year?: string }>();
  const router = useRouter();
  const newest = useYearEnd(id).window?.year;
  const report = useYearReport(id, Number(year) || newest || new Date().getFullYear());
  return (
    <ReportGate report={report}>
      <ReportScreen
        report={report}
        onLastPhoto={
          report.asksLastPhoto
            ? () =>
                router.push({
                  pathname: '/spaces/[id]/room-yearend-add',
                  params: { id, kind: 'last' },
                })
            : undefined
        }
        renderVideo={Clip ? (uri) => <Clip key={uri} uri={String(uri)} autoPlay /> : undefined}
      />
    </ReportGate>
  );
}
