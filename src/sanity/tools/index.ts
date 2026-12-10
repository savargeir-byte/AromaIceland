import { BasketIcon } from '@sanity/icons/Basket';
import { DashboardIcon } from '@sanity/icons/Dashboard';
import { HelpCircleIcon } from '@sanity/icons/HelpCircle';
import { ImagesIcon } from '@sanity/icons/Images';
import { PackageIcon } from '@sanity/icons/Package';
import { SearchIcon } from '@sanity/icons/Search';
import { TagIcon } from '@sanity/icons/Tag';
import { TranslateIcon } from '@sanity/icons/Translate';
import type { Tool } from 'sanity';
import { isAdministrator } from '../schemaTypes/helpers';
import { CatalogTool } from './catalog/CatalogTool';
import { CategoryTool } from './categories/CategoryTool';
import { DashboardTool } from './dashboard/DashboardTool';
import { HelpTool } from './help/HelpTool';
import { MediaTool } from './media/MediaTool';
import { OrdersTool } from './orders/OrdersTool';
import { SeoTool } from './seo/SeoTool';
import { TranslationsTool } from './translations/TranslationsTool';

/** Owner tools. Names are URL segments (/studio/<name>) and are used by the QA scripts. */
export const ownerTools = {
  yfirlit: { name: 'yfirlit', title: 'Yfirlit', icon: DashboardIcon, component: DashboardTool },
  pantanir: { name: 'pantanir', title: 'Pantanir', icon: BasketIcon, component: OrdersTool },
  vorur: { name: 'vorur', title: 'Vörur', icon: PackageIcon, component: CatalogTool },
  flokkar: { name: 'flokkar', title: 'Flokkar', icon: TagIcon, component: CategoryTool },
  myndasafn: { name: 'myndasafn', title: 'Myndasafn', icon: ImagesIcon, component: MediaTool },
  thydingar: { name: 'thydingar', title: 'Þýðingar', icon: TranslateIcon, component: TranslationsTool },
  seo: { name: 'seo', title: 'SEO', icon: SearchIcon, component: SeoTool },
  hjalp: { name: 'hjalp', title: 'Hjálp', icon: HelpCircleIcon, component: HelpTool },
} satisfies Record<string, Tool>;

/** Tools only administrators see (developer / advanced). */
export const ADMIN_ONLY_TOOLS: ReadonlySet<string> = new Set(['vision', 'releases']);

/** Navbar order: Yfirlit first so it is the landing screen. */
export const TOOL_ORDER = ['yfirlit', 'pantanir', 'vorur', 'flokkar', 'efni', 'myndasafn', 'thydingar', 'seo', 'forskodun', 'hjalp'] as const;

/**
 * Compose the final tool list from the plugin tools (structure "efni",
 * presentation "forskodun", vision, releases …) and the owner tools.
 * Non-administrators never see developer tools.
 */
export function composeTools(prev: Tool[], currentUser: { roles?: { name: string }[] } | null | undefined): Tool[] {
  const admin = isAdministrator(currentUser);
  const all = new Map<string, Tool>([...prev.map((t) => [t.name, t] as const), ...Object.values(ownerTools).map((t) => [t.name, t as Tool] as const)]);
  const ordered: Tool[] = [];
  for (const name of TOOL_ORDER) {
    const tool = all.get(name);
    if (tool) ordered.push(tool);
    all.delete(name);
  }
  for (const tool of all.values()) {
    if (ADMIN_ONLY_TOOLS.has(tool.name) && !admin) continue;
    ordered.push(tool.name === 'vision' ? { ...tool, title: 'GROQ (forritarar)' } : tool);
  }
  return ordered;
}
