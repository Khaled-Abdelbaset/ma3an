import { t, type MessageKey } from '@/i18n';
import { toLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format';

/** "Today", "Yesterday", or the weekday with day/month, for a `YYYY-MM-DD` local day. */
export function dayLabel(day: string, now: Date = new Date()): string {
  if (day === toLocalDateString(now)) return t('room.today');
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (day === toLocalDateString(yesterday)) return t('room.yesterday');
  const [year, month, date] = day.split('-').map(Number);
  const weekday = new Date(year, month - 1, date).getDay();
  const name = t(`todayUi.day.long.${weekday}` as MessageKey);
  const short = `${formatNumber(date)}/${formatNumber(month)}`;
  return year === now.getFullYear()
    ? `${name} ${short}`
    : `${name} ${short}/${formatNumber(year).replace(/[,٬]/g, '')}`;
}
