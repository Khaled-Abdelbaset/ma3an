import { useLocalSearchParams } from 'expo-router';

import { YearQuestionsScreen } from '@/features/yearend/components/questions-screen';

export default function YearQuestionsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <YearQuestionsScreen spaceId={id} />;
}
