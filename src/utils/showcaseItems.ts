import { PlatformState, Tenant, TenantCategory, WebsiteTemplate } from '../types';

export type ShowcaseBucket =
  | 'medical'
  | 'beauty'
  | 'food'
  | 'business'
  | 'logistics'
  | 'realestate';

export interface ShowcaseWorkItem {
  key: string;
  rawKey: string;
  kind: 'default' | 'featured-tenant';
  bucket: ShowcaseBucket;
  slug: string;
  tenantId: string;
  templateId: WebsiteTemplate;
  category: TenantCategory;
  categoryLabelAR: string;
  categoryLabelTR: string;
  categoryLabelEN: string;
  langBadge: string;
  nameAR: string;
  nameTR: string;
  nameEN: string;
  descAR: string;
  descTR: string;
  descEN: string;
  previewTenant: Tenant;
}

export const SHOWCASE_HIDDEN_PREFIX = 'showcase:';

export function toShowcaseHiddenKey(tenantId: string): string {
  return `${SHOWCASE_HIDDEN_PREFIX}${tenantId}`;
}

/**
 * Ordered default showcase shortcuts — strictly resolved against real existing
 * subscriber sites in `state.tenants` (never synthetic duplicate code).
 */
const DEFAULT_SHOWCASE_SLUGS: readonly string[] = [
  'dar-al-nokhba-store',
  'nakhat-alsharq',
  'al-nokhba-clinic',
  'al-sultan-barber',
  'nova-advisory',
  'qaf-cafe',
  'basma-kids-dental',
  'auto-heritage',
  'vitapure-lab',
  'aquaflow-energy',
  'mada-architecture',
  'neon-arcade-lounge',
  'lumiere-beauty',
  'syal-express',
];

const DEFAULT_SHOWCASE_SLUG_SET = new Set<string>(DEFAULT_SHOWCASE_SLUGS);

export function isDefaultShowcaseSlug(slug: string): boolean {
  return DEFAULT_SHOWCASE_SLUG_SET.has(slug);
}

/**
 * Backward-compatibility mapping so any legacy preset-ID entries previously saved
 * in `hiddenPresetIds` continue hiding their corresponding subscriber shortcut.
 */
const SLUG_TO_LEGACY_PRESET_ID: Record<string, string> = {
  'nakhat-alsharq': 'preset-restaurant',
  'dar-al-nokhba-store': 'preset-store',
  'al-nokhba-clinic': 'preset-clinic',
  'al-sultan-barber': 'preset-salon',
  'nova-advisory': 'preset-executive-advisory',
  'qaf-cafe': 'preset-specialty-cafe',
  'basma-kids-dental': 'preset-pediatric-dental',
  'auto-heritage': 'preset-classic-motors',
  'vitapure-lab': 'preset-wellness-product',
  'aquaflow-energy': 'preset-industrial-energy',
  'mada-architecture': 'preset-architecture-studio',
  'neon-arcade-lounge': 'preset-retro-cyberpunk',
};

export function getShowcaseHideKeysForTenant(tenant: Pick<Tenant, 'id' | 'slug'>): string[] {
  const keys = [toShowcaseHiddenKey(tenant.id), tenant.id, tenant.slug];
  const legacyPreset = SLUG_TO_LEGACY_PRESET_ID[tenant.slug];
  if (legacyPreset) keys.push(legacyPreset);
  return keys;
}

export function isTenantHiddenFromShowcase(
  tenant: Pick<Tenant, 'id' | 'slug'>,
  hiddenKeys: Set<string>
): boolean {
  return getShowcaseHideKeysForTenant(tenant).some((k) => hiddenKeys.has(k));
}

export function getCategoryShowcaseBucket(category: TenantCategory, slug?: string): ShowcaseBucket {
  if (slug === 'syal-express') return 'logistics';
  if (slug === 'lumiere-beauty' || slug === 'velvet-salon') return 'beauty';
  if (slug === 'dentocare-riyadh' || slug === 'basma-kids-dental') return 'medical';
  if (slug === 'roast-mile-cafe' || slug === 'qaf-cafe') return 'food';
  if (slug === 'mada-architecture') return 'realestate';
  switch (category) {
    case 'عيادة وطب':
      return 'medical';
    case 'صالون وحلاقة':
      return 'beauty';
    case 'مطعم وكافيه':
      return 'food';
    case 'عقارات ومقاولات':
      return 'realestate';
    case 'مركز خدمات وصيانة':
      return 'logistics';
    default:
      return 'business';
  }
}

export function getLangBadgeForTemplate(templateId: WebsiteTemplate, isReplica?: boolean): string {
  if (isReplica || templateId === 'architecture-studio') return 'EN';
  if (templateId === 'classic-motors' || templateId === 'industrial-energy') return 'EN · AR';
  if (templateId === 'wellness-product') return 'AR · EN';
  return 'AR · TR · EN';
}

function getCategoryLabels(
  category: TenantCategory,
  slug?: string
): { ar: string; tr: string; en: string } {
  if (slug === 'lumiere-beauty') {
    return { ar: 'عناية وتجميل', tr: 'Cilt Bakım', en: 'Skincare' };
  }
  if (slug === 'syal-express') {
    return { ar: 'شحن ولوجستيات', tr: 'Kargo & Lojistik', en: 'Air Cargo' };
  }
  if (slug === 'velvet-salon') {
    return { ar: 'صالون تجميل', tr: 'Güzellik Salonu', en: 'Beauty Salon' };
  }
  if (slug === 'dentocare-riyadh') {
    return { ar: 'عيادة أسنان', tr: 'Diş Kliniği', en: 'Dental Clinic' };
  }
  if (slug === 'roast-mile-cafe') {
    return { ar: 'قهوة مختصة', tr: 'Özel Kahve', en: 'Specialty Coffee' };
  }
  switch (category) {
    case 'عيادة وطب':
      return { ar: 'عيادات وطب', tr: 'Klinik & Tıp', en: 'Medical & Clinic' };
    case 'صالون وحلاقة':
      return { ar: 'تجميل وصالونات', tr: 'Güzellik & Salon', en: 'Beauty & Salon' };
    case 'مطعم وكافيه':
      return { ar: 'مطاعم وكافيهات', tr: 'Restoran & Kafe', en: 'Dining & Cafe' };
    case 'عقارات ومقاولات':
      return { ar: 'عقارات ومعمار', tr: 'Emlak & Mimarlık', en: 'Real Estate & Arch' };
    case 'مركز خدمات وصيانة':
      return { ar: 'خدمات وهندسة', tr: 'Hizmet & Mühendislik', en: 'Services & Tech' };
    default:
      return { ar: 'شركات وأعمال', tr: 'Kurumsal', en: 'Business' };
  }
}

function buildTenantShowcaseItem(
  tenant: Tenant,
  kind: 'default' | 'featured-tenant'
): ShowcaseWorkItem {
  const labels = getCategoryLabels(tenant.category, tenant.slug);
  const isReplica =
    tenant.slug === 'lumiere-beauty' ||
    tenant.slug === 'velvet-salon' ||
    tenant.slug === 'dentocare-riyadh' ||
    tenant.slug === 'roast-mile-cafe';

  return {
    key: `tenant:${tenant.id}`,
    rawKey: kind === 'default' ? toShowcaseHiddenKey(tenant.id) : tenant.id,
    kind,
    bucket: getCategoryShowcaseBucket(tenant.category, tenant.slug),
    slug: tenant.slug,
    tenantId: tenant.id,
    templateId: tenant.templateId,
    category: tenant.category,
    categoryLabelAR: labels.ar,
    categoryLabelTR: labels.tr,
    categoryLabelEN: labels.en,
    langBadge:
      tenant.slug === 'syal-express'
        ? 'TR · AR · EN'
        : tenant.slug === 'lumiere-beauty'
        ? 'AR · EN'
        : getLangBadgeForTemplate(tenant.templateId, isReplica),
    nameAR: tenant.name,
    nameTR: tenant.nameTR || tenant.name,
    nameEN: tenant.nameEN || tenant.name,
    descAR: tenant.tagline || tenant.description,
    descTR: tenant.taglineTR || tenant.tagline || tenant.description,
    descEN: tenant.taglineEN || tenant.tagline || tenant.description,
    previewTenant: tenant,
  };
}

/**
 * Returns ONLY real subscriber sites from `state.tenants` that belong to the default
 * showcase set. Deleting a subscriber site automatically removes it here too.
 */
export function getDefaultShowcaseItems(state: PlatformState): ShowcaseWorkItem[] {
  const bySlug = new Map<string, Tenant>();
  for (const t of state.tenants) {
    if (!bySlug.has(t.slug)) {
      bySlug.set(t.slug, t);
    }
  }

  const items: ShowcaseWorkItem[] = [];
  for (const slug of DEFAULT_SHOWCASE_SLUGS) {
    const tenant = bySlug.get(slug);
    if (!tenant) continue;
    items.push(buildTenantShowcaseItem(tenant, 'default'));
  }
  return items;
}

/**
 * Active «بعض أعمالنا» list for both the public landing page and Master Showcase tab.
 * Every item is a live shortcut to a real subscriber site in `state.tenants`.
 */
export function getLandingShowcaseItems(state: PlatformState): ShowcaseWorkItem[] {
  const hiddenKeys = new Set(state.settings.hiddenPresetIds || []);
  const defaults = getDefaultShowcaseItems(state).filter(
    (item) => !isTenantHiddenFromShowcase(item.previewTenant, hiddenKeys)
  );
  const usedTenantIds = new Set(defaults.map((item) => item.tenantId));

  const featuredIds = state.settings.featuredTenantIds || [];
  const added: ShowcaseWorkItem[] = [];
  for (const tid of featuredIds) {
    const tenant = state.tenants.find((x) => x.id === tid);
    if (!tenant || usedTenantIds.has(tenant.id)) continue;
    usedTenantIds.add(tenant.id);
    added.push(buildTenantShowcaseItem(tenant, 'featured-tenant'));
  }

  return [...defaults, ...added];
}

export function getHiddenDefaultShowcaseItems(state: PlatformState): ShowcaseWorkItem[] {
  const hiddenKeys = new Set(state.settings.hiddenPresetIds || []);
  const featuredSet = new Set(state.settings.featuredTenantIds || []);
  return getDefaultShowcaseItems(state).filter(
    (item) =>
      !featuredSet.has(item.tenantId) &&
      isTenantHiddenFromShowcase(item.previewTenant, hiddenKeys)
  );
}

export function getAddableTenantsForShowcase(state: PlatformState): Tenant[] {
  const active = getLandingShowcaseItems(state);
  const shownTenantIds = new Set(active.map((i) => i.tenantId));
  return state.tenants.filter((t) => !shownTenantIds.has(t.id));
}
