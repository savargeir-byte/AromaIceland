import { BasketIcon } from '@sanity/icons/Basket';
import { CheckmarkIcon } from '@sanity/icons/Checkmark';
import { CloseIcon } from '@sanity/icons/Close';
import { DashboardIcon } from '@sanity/icons/Dashboard';
import { LeaveIcon } from '@sanity/icons/Leave';
import { MenuIcon } from '@sanity/icons/Menu';
import { PackageIcon } from '@sanity/icons/Package';
import { TranslateIcon } from '@sanity/icons/Translate';
import { Avatar, Box, Button, Card, Flex, Stack, Text } from '@sanity/ui';
import { Menu, MenuButton, MenuDivider, MenuItem } from '@sanity/ui/menu';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useCurrentUser, useWorkspace, type LayoutProps, type NavbarProps } from 'sanity';
import { useRouterState } from 'sanity/router';
import { StudioIcon } from '../components/StudioIcon';
import { MIDNIGHT_STEEL as C } from '../theme';
import { useStudioNav } from '../tools/shared';
import { AdminLocaleProvider, TOOL_TITLES_EN, useAdminLocale, useT, type AdminLocale } from './i18n';
import { badgeText, OrderCountProvider, useOpenOrderCount } from './order-count';
import { openCmsOrders } from '../lib/orders';
import { useIsPhone } from './useIsPhone';

/**
 * Mobile administration shell (M10.9).
 *
 * Phones (< 600 px, Sanity media index 0–1) get a dedicated layout instead of a
 * squeezed desktop: a compact header (logo, current tool, Orders button with
 * the open-order badge, user menu holding language and sign-out) and a bottom
 * navigation (Yfirlit · Pantanir · Vörur · Meira). Tablets and desktops keep
 * Sanity's own navbar, with the Orders button and language switch added on the
 * right, so no desktop function is lost.
 */

const BOTTOM_NAV_HEIGHT = 60;

/** Global phone fixes: no iOS zoom on focus (16 px inputs), no horizontal overflow, contained native scrolling. */
const PHONE_CSS = `
@media (max-width:599px){
  html,body{overflow-x:hidden;overscroll-behavior-y:none}
  [data-ui="ToolFrame"],[data-ui="PaneContent"]{-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
  [data-testid="studio-layout"] input,[data-testid="studio-layout"] textarea,[data-testid="studio-layout"] select,
  [data-ui="Dialog"] input,[data-ui="Dialog"] textarea,[data-ui="Dialog"] select{font-size:16px!important}
  [data-testid="studio-layout"] button,[data-testid="studio-layout"] a,.aroma-bottom-nav button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
}
.aroma-nav-btn:focus-visible{outline:2px solid ${C.accentSteel};outline-offset:-2px}
`;

export function AdminLayout(props: LayoutProps) {
  return (
    <AdminLocaleProvider>
      <OrderCountProvider>
        <style>{PHONE_CSS}</style>
        <PhoneFrame>{props.renderDefault(props)}</PhoneFrame>
      </OrderCountProvider>
    </AdminLocaleProvider>
  );
}

function PhoneFrame({ children }: { children: React.ReactNode }) {
  const phone = useIsPhone();
  if (!phone) return <>{children}</>;
  // Grid: the Studio fills the first row, the bottom navigation takes real space
  // in the second (it never covers a Publish button or the last list item).
  return (
    <div
      style={{
        height: '100%',
        display: 'grid',
        gridTemplateRows: 'minmax(0, 1fr) auto',
      }}
    >
      <div style={{ minHeight: 0, minWidth: 0 }}>{children}</div>
      <BottomNav />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Navbar                                                                      */
/* -------------------------------------------------------------------------- */

export function AdminNavbar(props: NavbarProps) {
  const phone = useIsPhone();
  if (phone) return <PhoneHeader />;
  return (
    <Flex align="stretch" style={{ background: C.bg, borderBottom: `1px solid ${C.border}` }}>
      <Box flex={1} style={{ minWidth: 0 }}>
        {props.renderDefault(props)}
      </Box>
      <Flex align="center" gap={2} paddingX={3} style={{ flexShrink: 0 }}>
        <OrdersButton />
        <LanguageSwitch />
      </Flex>
    </Flex>
  );
}

function useActiveTool() {
  const name = useRouterState((s) => (typeof s.tool === 'string' ? s.tool : '')) || 'yfirlit';
  const { tools } = useWorkspace();
  const { locale } = useAdminLocale();
  const tool = tools.find((t) => t.name === name);
  const title = (locale === 'en' && TOOL_TITLES_EN[name]) || tool?.title || name;
  return { name, title };
}

function PhoneHeader() {
  const active = useActiveTool();
  const nav = useStudioNav();
  const t = useT();
  return (
    <Card
      as="header"
      data-ui="Navbar"
      data-testid="studio-navbar"
      paddingX={3}
      style={{
        background: C.bg,
        borderBottom: `1px solid ${C.borderStrong}`,
        paddingTop: 'env(safe-area-inset-top, 0px)',
      }}
    >
      <Flex align="center" gap={2} style={{ height: 52 }}>
        <button
          type="button"
          className="aroma-nav-btn"
          onClick={() => nav.go('/yfirlit')}
          aria-label={t('Yfirlit – forsíða vefstjórnar', 'Dashboard – admin home')}
          style={{
            ...BARE_BUTTON,
            width: 34,
            height: 34,
            flexShrink: 0,
            borderRadius: 8,
          }}
        >
          <StudioIcon />
        </button>
        <Box flex={1} style={{ minWidth: 0 }}>
          <Text as="h1" size={2} weight="semibold" textOverflow="ellipsis" style={{ color: C.text }}>
            {active.title}
          </Text>
        </Box>
        <OrdersButton compact />
        <UserMenu />
      </Flex>
    </Card>
  );
}

const BARE_BUTTON = {
  appearance: 'none',
  border: 0,
  background: 'transparent',
  padding: 0,
  margin: 0,
  cursor: 'pointer',
  color: 'inherit',
  font: 'inherit',
} as const;

/** Red numeric badge. Hidden at 0; "99+" above 99. */
export function CountBadge({ count, label, style }: { count: number; label: string; style?: React.CSSProperties }) {
  if (count <= 0) return null;
  return (
    <span
      aria-label={label}
      data-testid="open-order-badge"
      style={{
        minWidth: 20,
        height: 20,
        padding: '0 6px',
        borderRadius: 999,
        background: '#DC2626',
        color: '#fff',
        fontSize: 12,
        fontWeight: 700,
        lineHeight: '20px',
        textAlign: 'center',
        boxShadow: `0 0 0 2px ${C.bg}`,
        boxSizing: 'border-box',
        fontVariantNumeric: 'tabular-nums',
        ...style,
      }}
    >
      {badgeText(count)}
    </span>
  );
}

function openOrdersLabel(t: ReturnType<typeof useT>, count: number | null) {
  if (count === null) return t('Pantanir', 'Orders');
  return count === 1 ? t('Pantanir – 1 óafgreidd', 'Orders – 1 unfulfilled') : t(`Pantanir – ${count} óafgreiddar`, `Orders – ${count} unfulfilled`);
}

function OrdersButton({ compact }: { compact?: boolean }) {
  const { count } = useOpenOrderCount();
  const t = useT();
  const n = count ?? 0;
  return (
    <button
      type="button"
      className="aroma-nav-btn"
      data-testid="header-orders-button"
      onClick={openCmsOrders}
      aria-label={openOrdersLabel(t, count)}
      title={openOrdersLabel(t, count)}
      style={{
        ...BARE_BUTTON,
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 40,
        minWidth: 44,
        padding: compact ? '0 10px' : '0 12px',
        borderRadius: 10,
        border: `1px solid ${n ? 'rgba(248,113,113,0.55)' : C.borderStrong}`,
        background: n ? 'rgba(220,38,38,0.14)' : C.card,
        color: C.text,
        fontSize: 14,
        fontWeight: 600,
      }}
    >
      <BasketIcon style={{ fontSize: 22 }} />
      {compact ? null : <span>{t('Pantanir', 'Orders')}</span>}
      {compact ? <CountBadge count={n} label="" style={{ position: 'absolute', top: -6, right: -6 }} /> : <CountBadge count={n} label="" />}
    </button>
  );
}

function LanguageSwitch() {
  const { locale, setLocale } = useAdminLocale();
  return (
    <Flex
      role="group"
      aria-label="Tungumál / Language"
      style={{
        border: `1px solid ${C.borderStrong}`,
        borderRadius: 8,
        overflow: 'hidden',
      }}
    >
      {(['is', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          className="aroma-nav-btn"
          aria-pressed={locale === l}
          onClick={() => setLocale(l)}
          style={{
            ...BARE_BUTTON,
            height: 32,
            padding: '0 10px',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '0.04em',
            background: locale === l ? C.steel : 'transparent',
            color: locale === l ? C.text : C.silver,
          }}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </Flex>
  );
}

const LANGUAGES: { value: AdminLocale; label: string }[] = [
  { value: 'is', label: 'Íslenska' },
  { value: 'en', label: 'English' },
];

function UserMenu() {
  const user = useCurrentUser();
  const { auth } = useWorkspace();
  const { locale, setLocale } = useAdminLocale();
  const t = useT();
  const initials = (user?.name ?? '?')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <MenuButton
      id="aroma-user-menu"
      button={
        <button
          type="button"
          className="aroma-nav-btn"
          aria-label={t('Notandavalmynd', 'User menu')}
          data-testid="user-menu-button"
          style={{
            ...BARE_BUTTON,
            width: 44,
            height: 44,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 999,
          }}
        >
          <Avatar size={1} src={user?.profileImage} initials={initials} color="blue" />
        </button>
      }
      popover={{ portal: true, placement: 'bottom-end', constrainSize: true }}
      menu={
        <Menu style={{ minWidth: 240 }}>
          <Box paddingX={3} paddingY={3}>
            <Stack gap={2}>
              <Text size={1} weight="semibold" textOverflow="ellipsis">
                {user?.name ?? t('Notandi', 'User')}
              </Text>
              {user?.email ? (
                <Text size={1} muted textOverflow="ellipsis">
                  {user.email}
                </Text>
              ) : null}
            </Stack>
          </Box>
          <MenuDivider />
          <Box paddingX={3} paddingTop={2} paddingBottom={1}>
            <Flex gap={2} align="center">
              <Text size={1} muted>
                <TranslateIcon />
              </Text>
              <Text size={0} weight="semibold" muted style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {t('Tungumál', 'Language')}
              </Text>
            </Flex>
          </Box>
          {LANGUAGES.map((l) => (
            <MenuItem
              key={l.value}
              text={l.label}
              iconRight={locale === l.value ? CheckmarkIcon : undefined}
              pressed={locale === l.value}
              onClick={() => setLocale(l.value)}
              padding={3}
              lang={l.value}
            />
          ))}
          <MenuDivider />
          <MenuItem icon={LeaveIcon} text={t('Skrá út', 'Sign out')} tone="critical" padding={3} onClick={() => void auth.logout?.()} />
        </Menu>
      }
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Bottom navigation                                                           */
/* -------------------------------------------------------------------------- */

const PRIMARY = ['yfirlit', 'pantanir', 'vorur'] as const;

function BottomNav() {
  const active = useActiveTool();
  const nav = useStudioNav();
  const t = useT();
  const { count } = useOpenOrderCount();
  const [moreOpen, setMoreOpen] = useState(false);
  const inMore = !PRIMARY.includes(active.name as (typeof PRIMARY)[number]);

  const items: {
    id: string;
    label: string;
    icon: ComponentType;
    onClick: () => void;
    active: boolean;
    badge?: number;
  }[] = [
    {
      id: 'yfirlit',
      label: t('Yfirlit', 'Dashboard'),
      icon: DashboardIcon,
      onClick: () => nav.go('/yfirlit'),
      active: active.name === 'yfirlit',
    },
    {
      id: 'pantanir',
      label: t('Pantanir', 'Orders'),
      icon: BasketIcon,
      onClick: () => nav.go('/pantanir'),
      active: active.name === 'pantanir',
      badge: count ?? 0,
    },
    {
      id: 'vorur',
      label: t('Vörur', 'Products'),
      icon: PackageIcon,
      onClick: () => nav.go('/vorur'),
      active: active.name === 'vorur',
    },
    {
      id: 'more',
      label: t('Meira', 'More'),
      icon: MenuIcon,
      onClick: () => setMoreOpen(true),
      active: inMore || moreOpen,
    },
  ];

  return (
    <>
      <nav
        className="aroma-bottom-nav"
        aria-label={t('Aðalvalmynd', 'Main navigation')}
        data-testid="bottom-nav"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          background: C.bgDeep,
          borderTop: `1px solid ${C.borderStrong}`,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          position: 'relative',
          zIndex: 100,
        }}
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="aroma-nav-btn"
            onClick={item.onClick}
            aria-current={item.active && item.id !== 'more' ? 'page' : undefined}
            aria-haspopup={item.id === 'more' ? 'dialog' : undefined}
            aria-label={item.id === 'pantanir' ? openOrdersLabel(t, count) : item.label}
            data-testid={`bottom-nav-${item.id}`}
            style={{
              ...BARE_BUTTON,
              height: BOTTOM_NAV_HEIGHT,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              color: item.active ? C.accentSteel : C.silver,
              position: 'relative',
            }}
          >
            {item.active ? (
              <span
                aria-hidden
                style={{
                  position: 'absolute',
                  top: 0,
                  left: '28%',
                  right: '28%',
                  height: 3,
                  borderRadius: '0 0 3px 3px',
                  background: C.accentSteel,
                }}
              />
            ) : null}
            <span
              style={{
                position: 'relative',
                display: 'inline-flex',
                fontSize: 25,
                lineHeight: 0,
              }}
            >
              <item.icon />
              {item.badge ? <CountBadge count={item.badge} label="" style={{ position: 'absolute', top: -6, left: 16 }} /> : null}
            </span>
            <span
              style={{
                fontSize: 11,
                fontWeight: item.active ? 700 : 500,
                lineHeight: 1.2,
              }}
            >
              {item.label}
            </span>
          </button>
        ))}
      </nav>
      {moreOpen ? <MoreSheet activeName={active.name} onClose={() => setMoreOpen(false)} /> : null}
    </>
  );
}

/** "Meira": every other tool (Flokkar, Efni, Myndasafn …, developer tools for administrators). */
function MoreSheet({ activeName, onClose }: { activeName: string; onClose: () => void }) {
  const { tools } = useWorkspace();
  const { locale } = useAdminLocale();
  const nav = useStudioNav();
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);
  const rest = tools.filter((tool) => !PRIMARY.includes(tool.name as (typeof PRIMARY)[number]));

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(3,6,10,0.62)',
        display: 'flex',
        alignItems: 'flex-end',
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={t('Fleiri verkfæri', 'More tools')}
        data-testid="more-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxHeight: '80dvh',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          background: C.card,
          borderTop: `1px solid ${C.borderStrong}`,
          borderRadius: '16px 16px 0 0',
          padding: `8px 12px calc(12px + env(safe-area-inset-bottom, 0px))`,
          boxShadow: '0 -12px 40px rgba(0,0,0,0.45)',
        }}
      >
        <Flex align="center" justify="space-between" paddingX={1} paddingY={2}>
          <Text size={2} weight="semibold">
            {t('Fleiri verkfæri', 'More tools')}
          </Text>
          <Button icon={CloseIcon} mode="bleed" padding={3} aria-label={t('Loka', 'Close')} onClick={onClose} />
        </Flex>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 8,
          }}
        >
          {rest.map((tool) => {
            const Icon = tool.icon;
            const current = tool.name === activeName;
            return (
              <button
                key={tool.name}
                type="button"
                className="aroma-nav-btn"
                data-testid={`more-${tool.name}`}
                aria-current={current ? 'page' : undefined}
                onClick={() => {
                  onClose();
                  nav.go(`/${tool.name}`);
                }}
                style={{
                  ...BARE_BUTTON,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: 52,
                  padding: '10px 12px',
                  borderRadius: 12,
                  textAlign: 'left',
                  background: current ? C.steel : C.surface,
                  border: `1px solid ${current ? C.accentSteel : C.borderStrong}`,
                  color: C.text,
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                <span style={{ fontSize: 22, lineHeight: 0, color: C.accentSteel }}>{Icon ? <Icon /> : null}</span>
                <span
                  style={{
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {(locale === 'en' && TOOL_TITLES_EN[tool.name]) || tool.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
