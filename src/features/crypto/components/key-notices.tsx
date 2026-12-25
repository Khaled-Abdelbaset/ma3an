import { Banner } from '@/components/ui';
import { useTranslation } from '@/i18n';

import { useDeviceKey, usePartnerKeyNotice } from '../use-keys';

/** In the chat: another phone took my account, or my partner is on a new one. */
export function KeyNotices({ partnerId, partnerName }: { partnerId: string; partnerName: string }) {
  const { t } = useTranslation();
  const mine = useDeviceKey().data?.state;
  const partner = usePartnerKeyNotice(partnerId);
  return (
    <>
      {mine === 'replaced' ? <Banner tone="warning" message={t('keys.replaced')} /> : null}
      {partner.changed ? (
        <Banner
          tone="info"
          message={t('keys.partnerNewPhone', { name: partnerName })}
          onDismiss={partner.dismiss}
        />
      ) : null}
    </>
  );
}
