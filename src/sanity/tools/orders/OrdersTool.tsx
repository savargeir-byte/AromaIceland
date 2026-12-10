import { BasketIcon } from '@sanity/icons/Basket';
import { LaunchIcon } from '@sanity/icons/Launch';
import { LockIcon } from '@sanity/icons/Lock';
import { RefreshIcon } from '@sanity/icons/Refresh';
import { Button, Card, Flex, Stack, Text } from '@sanity/ui';
import { useT } from '../../admin/i18n';
import { badgeText, useOpenOrderCount } from '../../admin/order-count';
import { CMS_ORDERS_URL, CMS_URL, openCmsOrders } from '../../lib/orders';
import { MIDNIGHT_STEEL as C } from '../../theme';
import { Section, ToolPage } from '../shared';

/**
 * Pantanir (M10.9). Orders and customer data live only in the private orders
 * database of the CMS (never in Sanity), so this page shows how many orders
 * need fulfilment and opens the CMS orders list, where they are handled.
 */
export function OrdersTool() {
  const { count, state, refresh } = useOpenOrderCount();
  const t = useT();
  const n = count ?? 0;
  const urgent = n > 0;

  const headline =
    state === 'loading'
      ? t('Sæki fjölda pantana…', 'Loading the order count…')
      : count === null
        ? t('Fjöldi pantana sést ekki hér', 'The order count is not available here')
        : n === 0
          ? t('Engar óafgreiddar pantanir', 'No unfulfilled orders')
          : n === 1
            ? t('1 pöntun bíður afgreiðslu', '1 order needs fulfilment')
            : t(`${n} pantanir bíða afgreiðslu`, `${n} orders need fulfilment`);

  return (
    <ToolPage icon={BasketIcon} title={t('Pantanir', 'Orders')} description={t('Pantanir eru afgreiddar í vefumsjón (CMS).', 'Orders are handled in the CMS.')}>
      <Card
        padding={[4, 5]}
        radius={4}
        shadow={2}
        data-testid="orders-summary"
        style={{
          background: urgent ? 'linear-gradient(135deg, rgba(127,29,29,0.55), rgba(18,25,32,1) 70%)' : C.card,
          border: `1px solid ${urgent ? 'rgba(248,113,113,0.6)' : C.borderStrong}`,
        }}
      >
        <Stack gap={4}>
          <Flex align="center" gap={4}>
            <Flex
              align="center"
              justify="center"
              style={{
                width: 64,
                height: 64,
                flexShrink: 0,
                borderRadius: 16,
                background: urgent ? '#DC2626' : C.steel,
                border: '1px solid rgba(160,196,230,0.35)',
                color: '#fff',
                fontSize: urgent ? 26 : 30,
                fontWeight: 800,
              }}
              aria-hidden
            >
              {urgent ? badgeText(n) : <BasketIcon />}
            </Flex>
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Text size={3} weight="bold" aria-live="polite" data-testid="orders-headline">
                {headline}
              </Text>
              <Text size={1} muted>
                {t('Óafgreiddar = nýjar, staðfestar, pakkaðar og sendar.', 'Unfulfilled = new, confirmed, packed and shipped.')}
              </Text>
            </Stack>
          </Flex>
          <Flex gap={2} wrap="wrap">
            <Button
              as="a"
              href={CMS_ORDERS_URL}
              target="_blank"
              rel="noopener"
              icon={LaunchIcon}
              text={t('Opna pantanir', 'Open orders')}
              tone={urgent ? 'critical' : 'primary'}
              padding={4}
              fontSize={2}
              style={{ flex: '1 1 220px' }}
              data-testid="open-cms-orders"
            />
            <Button icon={RefreshIcon} text={t('Uppfæra', 'Refresh')} mode="ghost" padding={4} fontSize={2} onClick={refresh} />
          </Flex>
        </Stack>
      </Card>

      {state === 'unavailable' ? (
        <Section title={t('Af hverju sést enginn fjöldi?', 'Why is there no number?')}>
          <Stack gap={3}>
            <Text size={1}>
              {t(
                'Fjöldinn er sóttur úr vefumsjóninni með innskráningu þinni þar. Skráðu þig inn í vefumsjón (hnappurinn hér að ofan) og komdu svo aftur — fjöldinn uppfærist sjálfkrafa.',
                'The count comes from the CMS using your sign-in there. Sign in to the CMS (button above) and come back — the count updates automatically.',
              )}
            </Text>
            <Button
              text={t('Opna vefumsjón', 'Open the CMS')}
              mode="ghost"
              icon={LaunchIcon}
              padding={3}
              onClick={openCmsOrders}
              style={{ justifySelf: 'start' }}
            />
            <Text size={0} muted>
              {CMS_URL}
            </Text>
          </Stack>
        </Section>
      ) : null}

      <Card padding={4} radius={3} style={{ background: C.surface, border: `1px solid ${C.border}` }}>
        <Flex gap={3} align="flex-start">
          <Text size={2} muted>
            <LockIcon />
          </Text>
          <Text size={1} muted>
            {t(
              'Upplýsingar um viðskiptavini (nöfn, heimilisföng, síma og netföng) eru eingöngu geymdar í lokuðum pantanagrunni vefumsjónarinnar, aldrei í Sanity.',
              'Customer details (names, addresses, phone numbers and e-mails) are kept only in the private orders database of the CMS, never in Sanity.',
            )}
          </Text>
        </Flex>
      </Card>
    </ToolPage>
  );
}
