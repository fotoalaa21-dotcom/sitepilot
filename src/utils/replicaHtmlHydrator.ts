import { PlatformState, Tenant, WebsiteTemplate } from '../types';
import { registerSignatureBuilder } from '../store/platformStore';
import { formatLatinNumber } from './formatters';

const SIGNATURE_TENANT_VERSIONS: Record<string, string> = {
  'tenant-sig-dental': 'minik-exact-v6',
  'tenant-sig-advisory': 'amiris-exact-v6',
  'tenant-sig-cafe': 'milecafe-exact-v6',
  'tenant-sig-milecafe': 'milecafe-replica-v1',
  'tenant-sig-velvet': 'velvet-salon-replica-v1',
  'tenant-sig-lumiere': 'lumiere-beauty-replica-v1',
  'tenant-sig-dentocare': 'dentocare-riyadh-replica-v1',
  'tenant-sig-syal': 'syal-express-replica-v1',
  'tenant-showroom': 'darnokhba-design-v6',
  'tenant-sig-motors': 'neoclassic-exact-v7',
  'tenant-sig-wellness': 'kreta-exact-v8',
  'tenant-sig-energy': 'wenile-exact-v7',
  'tenant-sig-arch': 'osama-exact-v7',
  'tenant-sig-cyberpunk': 'retro-cyberpunk-v3',
};

const SIGNATURE_TEMPLATE_IDS = new Set<WebsiteTemplate>([
  'executive-advisory',
  'specialty-cafe',
  'pediatric-dental',
  'classic-motors',
  'wellness-product',
  'industrial-energy',
  'architecture-studio',
  'retro-cyberpunk',
]);

function needsReplicaHydration(tenant: Tenant): boolean {
  const expectedMarker = SIGNATURE_TENANT_VERSIONS[tenant.id];
  if (!expectedMarker) return false;
  const html = (tenant.customHtml || '').trim();
  return !html || !html.includes(expectedMarker);
}

/**
 * Lazily registers the synchronous signature-site HTML builder so dashboards and
 * tenant creation forms can generate signature HTML without bundling 862 KB of
 * demo replicas into the initial public NFC/QR entry chunk.
 */
export async function preloadSignatureSiteBuilder(): Promise<void> {
  const mod = await import('../data/signatureSiteDesigns');
  registerSignatureBuilder(mod.buildSignatureSiteHtml);
}

async function buildReplicaHtmlForTenant(tenant: Tenant): Promise<string | null> {
  if (tenant.id === 'tenant-showroom') {
    const { buildDarNokhbaReplicaHtml } = await import('../data/darNokhbaReplica');
    return buildDarNokhbaReplicaHtml({
      nameAR: tenant.name || 'دار النخبة للعطور والهدايا الفاخرة',
      nameEN: tenant.nameEN || 'Dar Al Nokhba Luxury Perfumes & Gifts',
      nameTR: tenant.nameTR || 'Dar Al Nokhba Lüks Parfüm & Hediye',
      taglineAR: tenant.tagline || 'عطور شرقية وهدايا تنفيذية بتغليف فاخر للشركات والأفراد',
      taglineEN:
        tenant.taglineEN ||
        'Bespoke oriental perfumes and executive luxury gift boxes for individuals & corporations',
      taglineTR:
        tenant.taglineTR ||
        'Bireysel ve kurumsal özel tasarım oryantal parfümler ve lüks hediye kutuları',
      descriptionAR:
        tenant.description ||
        'دار متخصصة في العطور الشرقية والعود الملكي والهدايا التنفيذية الفاخرة في إسطنبول، مع تغليف مخصص للشركات وتوصيل سريع لكافة المناطق.',
      descriptionEN:
        tenant.descriptionEN ||
        'Boutique perfume house in Nisantasi, Istanbul specializing in royal oud, oriental fragrances, and bespoke corporate luxury gifts with fast delivery.',
      descriptionTR:
        tenant.descriptionTR ||
        'İstanbul Nişantaşı’nda özel tasarım oryantal parfümler, kraliyet ud koleksiyonları ve kurumsal hediye paketleri sunan butik parfüm evi.',
      city: tenant.city || 'إسطنبول — نيشانتاشي',
      address: tenant.address || 'شارع عبدي إيبكجي، صالة العرض الرئيسية، الطابق الأرضي',
      phone: tenant.phone || '+90 530 777 5544',
      whatsapp: tenant.whatsapp || '',
      email: tenant.ownerEmail || 'store@darnokhba.com',
      logoInitials: tenant.logoInitials || 'دن',
      coverImage: tenant.coverImage || '/stock/darnokhba/meeting-7.webp',
      accentColor: tenant.accentColor || '#7c3aed',
      items: (tenant.catalogItems || []).map((c) => ({
        id: c.id,
        category: c.category,
        title: c.title,
        description: c.description,
        priceLabel: c.priceTRY ? `${formatLatinNumber(c.priceTRY)} TL` : '',
        imageUrl: c.imageUrl,
      })),
      reviews: (tenant.reviews || []).map((r) => ({
        author: r.authorName,
        comment: r.comment,
        source: r.source,
        rating: r.rating,
      })),
      faqs: (tenant.faqs || []).map((f) => ({
        question: f.question,
        answer: f.answer,
      })),
    });
  }

  if (tenant.id === 'tenant-sig-milecafe') {
    const { buildMileCafeReplicaHtml } = await import('../data/mileCafeReplica');
    return buildMileCafeReplicaHtml({
      nameAR: tenant.name || 'روست مايل كافيه',
      nameEN: tenant.nameEN || 'Roast Mile Café',
      nameTR: tenant.nameTR || 'Roast Mile Café',
      city: tenant.city || 'Dubai',
      phone: tenant.phone || '+971 54 266 3322',
      whatsapp: tenant.whatsapp || '',
      email: tenant.ownerEmail || 'hello@roastmilecafe.com',
      coverImage: tenant.coverImage || '/stock/sig-cafe.webp',
    });
  }

  if (tenant.id === 'tenant-sig-velvet') {
    const { buildVelvetSalonReplicaHtml } = await import('../data/velvetSalonReplica');
    return buildVelvetSalonReplicaHtml({
      nameAR: tenant.name || 'ڤلڤت صالون وبيوتي سنتر',
      nameEN: tenant.nameEN || 'VELVET Salon & Beauty Center',
      nameTR: tenant.nameTR || 'VELVET Salon & Beauty Center',
      city: tenant.city || 'الرياض',
      phone: tenant.phone || '+966 55 987 6543',
      whatsapp: tenant.whatsapp || '',
      email: tenant.ownerEmail || 'concierge@velvetsalon.sa',
      coverImage: tenant.coverImage || '/stock/velvet/hero.webp',
    });
  }

  if (tenant.id === 'tenant-sig-lumiere') {
    const { buildLumiereBeautyReplicaHtml } = await import('../data/lumiereBeautyReplica');
    return buildLumiereBeautyReplicaHtml({
      nameAR: tenant.name || 'لوميير بيوتي سنتر',
      nameEN: tenant.nameEN || 'Lumière Beauty Center',
      nameTR: tenant.nameTR || 'Lumière Beauty Center',
      city: tenant.city || 'الرياض',
      phone: tenant.phone || '+966 55 123 4567',
      whatsapp: tenant.whatsapp || '',
      email: tenant.ownerEmail || 'concierge@lumierebeauty.sa',
      coverImage: tenant.coverImage || '/stock/lumiere/hero.webp',
    });
  }

  if (tenant.id === 'tenant-sig-dentocare') {
    const { buildDentoCareReplicaHtml } = await import('../data/dentocareReplica');
    return buildDentoCareReplicaHtml({
      nameAR: tenant.name || 'عيادات دنتوكير',
      nameEN: tenant.nameEN || 'DentoCare Clinics',
      nameTR: tenant.nameTR || 'DentoCare Clinics',
      city: tenant.city || 'الرياض',
      phone: tenant.phone || '+966 56 050 2760',
      whatsapp: tenant.whatsapp || '',
      email: tenant.ownerEmail || 'info@dentocare-riyadh.sa',
      coverImage: tenant.coverImage || '/stock/dentocare/hero.webp',
    });
  }

  if (tenant.id === 'tenant-sig-syal') {
    const { buildSyalExpressReplicaHtml } = await import('../data/syalExpressReplica');
    return buildSyalExpressReplicaHtml({
      nameAR: tenant.name || 'سيال إكسبرس',
      nameEN: tenant.nameEN || 'Syal Express',
      nameTR: tenant.nameTR || 'Syal Express',
      city: tenant.city || 'Berlin',
      phone: tenant.phone || '+49 30 5557 8210',
      whatsapp: tenant.whatsapp || '',
      email: tenant.ownerEmail || 'info@syal-express.com',
      coverImage: tenant.coverImage || '/stock/syal/slider1.webp',
    });
  }

  if (SIGNATURE_TEMPLATE_IDS.has(tenant.templateId)) {
    const { buildSignatureSiteHtml } = await import('../data/signatureSiteDesigns');
    registerSignatureBuilder(buildSignatureSiteHtml);
    return (
      buildSignatureSiteHtml(tenant.templateId, {
        nameAR: tenant.name,
        nameEN: tenant.nameEN || tenant.name,
        nameTR: tenant.nameTR || tenant.name,
        city: tenant.city || 'إسطنبول',
        phone: tenant.phone || '+90 534 888 1234',
        whatsapp: tenant.whatsapp || '905348881234',
        coverImage: tenant.coverImage || '/stock/sig-advisory.webp',
      }) || null
    );
  }

  return null;
}

/**
 * Dynamically hydrates built-in showcase replica HTML on demand so public NFC/QR
 * visitors opening a real client's page download 0 KB of demo replica templates.
 */
export async function hydrateShowcaseHtmlInState(
  state: PlatformState,
  options?: { targetSlug?: string; all?: boolean }
): Promise<PlatformState | null> {
  const candidates = options?.all
    ? state.tenants.filter(needsReplicaHydration)
    : options?.targetSlug
    ? state.tenants.filter((t) => t.slug === options.targetSlug && needsReplicaHydration(t))
    : [];

  if (options?.all) {
    // Also warm the synchronous signature builder for Master/Dashboard preset previews
    await preloadSignatureSiteBuilder().catch(() => {});
  }

  if (candidates.length === 0) return null;

  const updates = new Map<string, string>();
  await Promise.all(
    candidates.map(async (tenant) => {
      try {
        const html = await buildReplicaHtmlForTenant(tenant);
        if (html) {
          updates.set(tenant.id, html);
        }
      } catch {
        // Non-fatal fallback to React template
      }
    })
  );

  if (updates.size === 0) return null;

  return {
    ...state,
    tenants: state.tenants.map((t) => {
      const hydrated = updates.get(t.id);
      return hydrated ? { ...t, useCustomHtml: true, customHtml: hydrated } : t;
    }),
  };
}
