/**
 * What the report screens show (`report/`), from the year's rows: opened on this phone, files and
 * all, for `report/source.ts`. The shapes match `report/types.ts` field for field.
 * The server decides what is there: before 11 PM the partner's side is
 * empty, and wishes come at midnight.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { useSpecialDates } from '@/features/dates/use-dates';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useMemories } from '@/features/memories/use-memories';
import { firstTogether } from '@/features/dates/logic';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';

import { yearFileUri } from './api';
import { lastPhotoOpen } from './logic';
import { daysTogether, partnerYear, quizOf, type ReportSide } from './report-logic';
import type { YearItem } from './types';
import { useYearEnd } from './use-yearend';

export type Report = {
  year: number;
  me: ReportSide;
  partner: ReportSide;
  numbers?: { daysTogether?: number; memories?: number };
  openedCapsules?: { from: 'me' | 'partner'; text: string }[];
  /** False while the year is still being read and its files opened. */
  ready: boolean;
  error: string | null;
  reload: () => void;
  /** Midnight of the Room's zone, told by this phone's clock. */
  midnightAt?: number;
  /** Now is the time for the last photo, and I have not added mine. */
  asksLastPhoto: boolean;
};

/** The files of these items on the phone, by item id. */
function useFiles(spaceId: string, items: readonly YearItem[]) {
  const userId = useSession().session?.user.id ?? '';
  const withFile = items.filter((item) => item.value?.file);
  return useQuery({
    queryKey: queryKeys.yearFiles(userId, spaceId, withFile.map((item) => item.id).join()),
    queryFn: async () => {
      const uris: Record<string, string> = {};
      // One at a time: eight megabytes of video are enough to hold at once.
      for (const item of withFile) {
        const uri = await yearFileUri(spaceId, item.value!);
        if (uri) uris[item.id] = uri;
      }
      return uris;
    },
    enabled: !!userId && withFile.length > 0,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    refetchOnMount: 'always',
    placeholderData: keepPreviousData,
  });
}

export function useYearReport(spaceId: string, year: number): Report {
  const end = useYearEnd(spaceId, year);
  const { myName, partnerName } = useCoupleRoom(spaceId);
  const dates = useSpecialDates(spaceId);
  const { memories } = useMemories(spaceId);
  const files = useFiles(spaceId, end.items);
  const uris = files.data ?? {};
  const items = end.items.filter((item) => item.year === year);
  const sealedCapsule = end.window?.capsuleAuthors ?? [];
  const userId = useSession().session?.user.id ?? '';

  const side = (mine: boolean, name: string): ReportSide => {
    const own = items.filter((item) => item.mine === mine);
    const authored = sealedCapsule.some((id) => (id === userId) === mine);
    return {
      ...partnerYear(name, own, uris),
      quiz: quizOf(items, mine),
      capsuleSealed: authored || own.some((item) => item.kind === 'capsule'),
    };
  };

  const first = dates.data ? firstTogether(dates.data)?.date : undefined;
  return {
    year,
    me: side(true, myName),
    partner: side(false, partnerName),
    numbers: {
      daysTogether: first ? daysTogether(first, year) : undefined,
      memories: memories.filter((m) => m.day.startsWith(`${year}-`)).length || undefined,
    },
    openedCapsules: end.items
      .filter((item) => item.year === year - 1 && item.kind === 'capsule' && item.value?.text)
      .map((item) => ({ from: item.mine ? 'me' : 'partner', text: item.value!.text! })),
    ready: end.ready && (!files.isLoading || files.data !== undefined),
    error: end.error,
    reload: end.reload,
    asksLastPhoto:
      !!end.window &&
      lastPhotoOpen(end.window, end.now) &&
      !items.some((item) => item.mine && item.kind === 'last'),
    midnightAt: end.window ? Date.parse(end.window.midnightAt) - end.clockOffset : undefined,
  };
}

/** The keepsake shelf: every year there is, open once its 11 PM has passed. */
export function useShelf(spaceId: string): { year: number; open: boolean }[] {
  const { years, now } = useYearEnd(spaceId);
  return years.map((w) => ({ year: w.year, open: now >= Date.parse(w.revealAt) }));
}
