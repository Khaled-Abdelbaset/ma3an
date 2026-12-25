import { Banner } from '@/components/ui';
import { useTranslation } from '@/i18n';

import { useDeviceKey, usePartnerKey, usePartnerKeyNotice } from '../use-keys';
import { useRoomKeyStatus } from '../use-room-key';

/** In the chat: another phone took my account, or my partner is on a new one. */
export function KeyNotices({
  spaceId,
  partnerId,
  partnerName,
}: {
  spaceId: string;
  partnerId: string;
  partnerName: string;
}) {
  const { t } = useTranslation();
  const mine = useDeviceKey().data?.state;
  const partner = usePartnerKeyNotice(partnerId);
  const theirKey = usePartnerKey(partnerId).data;
  const roomStep = useRoomKeyStatus(spaceId).data?.step;
  return (
    <>
      {mine === 'ready' && theirKey === null ? (
        <Banner tone="info" message={t('keys.waitingPartner')} />
      ) : null}
      {mine === 'needsChoice' ? <Banner tone="info" message={t('keys.choiceNeeded')} /> : null}
      {mine === 'replaced' ? <Banner tone="warning" message={t('keys.replaced')} /> : null}
      {roomStep === 'waiting' ? <Banner tone="info" message={t('keys.roomLocked')} /> : null}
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
