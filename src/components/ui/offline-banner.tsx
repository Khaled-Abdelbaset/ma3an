import { t } from '@/i18n';
import { useIsOnline } from '@/lib/query/connectivity';

import { Banner } from './banner';

/**
 * A quiet notice for a screen that is showing its last saved copy because the phone cannot
 * reach the server. Renders nothing while online. Screens with no saved copy show their
 * normal error state with Retry instead.
 */
export function OfflineBanner() {
  const online = useIsOnline();
  if (online) return null;
  return <Banner tone="warning" message={t('offline.banner')} />;
}
