import { WebsiteTemplate } from '../types';
import {
  SignatureSiteContext,
  buildClassicMotorsHtml,
  buildExecutiveAdvisoryHtml,
  buildPediatricDentalHtml,
  buildSpecialtyCafeHtml,
} from './signatureSitesPart1';
import {
  buildArchitectureStudioHtml,
  buildIndustrialEnergyHtml,
  buildWellnessProductHtml,
} from './signatureSitesPart2';
import { buildRetroCyberpunkHtml } from './retroCyberpunkSite';

export type { SignatureSiteContext };

/**
 * Returns a complete, standalone, multi-language animated HTML/CSS/JS site
 * faithfully engineered for each bespoke showcase template.
 */
export function buildSignatureSiteHtml(
  templateId: WebsiteTemplate,
  ctx: SignatureSiteContext
): string | undefined {
  switch (templateId) {
    case 'pediatric-dental':
      return buildPediatricDentalHtml(ctx);
    case 'executive-advisory':
      return buildExecutiveAdvisoryHtml(ctx);
    case 'specialty-cafe':
      return buildSpecialtyCafeHtml(ctx);
    case 'classic-motors':
      return buildClassicMotorsHtml(ctx);
    case 'wellness-product':
      return buildWellnessProductHtml(ctx);
    case 'industrial-energy':
      return buildIndustrialEnergyHtml(ctx);
    case 'architecture-studio':
      return buildArchitectureStudioHtml(ctx);
    case 'retro-cyberpunk':
      return buildRetroCyberpunkHtml(ctx);
    default:
      return undefined;
  }
}
