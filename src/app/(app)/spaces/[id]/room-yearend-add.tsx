import { useLocalSearchParams } from 'expo-router';

import { YearAddScreen } from '@/features/yearend/components/add-screen';
import { KINDS, type YearKind } from '@/features/yearend/types';

export default function YearAddRoute() {
  const { id, kind, slot, ref } = useLocalSearchParams<{
    id: string;
    kind: string;
    slot?: string;
    ref?: string;
  }>();
  const known = KINDS.includes(kind as YearKind) ? (kind as YearKind) : 'letter';
  return <YearAddScreen spaceId={id} kind={known} slot={Number(slot) || 0} refId={ref} />;
}
