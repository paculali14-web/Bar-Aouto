import type { Campaign, CatalogItem } from '@prisma/client';
import { getItemPrice } from './utils';

export interface CartItemInput {
  catalogItemId: string;
  quantity: number;
}

export interface EvaluatedCampaign {
  campaignId: string;
  name: string;
  campaignType: string;
  description: string;
  discountAmount: number;
  freeItemId?: string | null;
  freeItemName?: string | null;
}

export function evaluateCampaigns(
  campaigns: Campaign[],
  catalogMap: Map<string, CatalogItem>,
  items: CartItemInput[],
  vehicleType: string,
  currentWashCount: number
): EvaluatedCampaign[] {
  const now = new Date();
  const results: EvaluatedCampaign[] = [];

  const cartLines = items
    .map((it) => {
      const cat = catalogMap.get(it.catalogItemId);
      if (!cat) return null;
      const unitPrice = getItemPrice(cat.pricesByVehicleType, vehicleType);
      return {
        catalogItemId: it.catalogItemId,
        quantity: it.quantity,
        unitPrice,
        lineTotal: unitPrice * it.quantity,
        item: cat,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = cartLines.reduce((sum, l) => sum + l.lineTotal, 0);
  if (subtotal <= 0) return results;

  for (const camp of campaigns) {
    if (!camp.isActive) continue;
    if (camp.validUntil && new Date(camp.validUntil) < now) continue;

    let targetIds: string[] = [];
    try {
      const parsed = JSON.parse(camp.targetItemIds || '[]');
      if (Array.isArray(parsed)) targetIds = parsed;
    } catch {
      targetIds = [];
    }

    const matchingLines =
      targetIds.length > 0
        ? cartLines.filter((l) => targetIds.includes(l.catalogItemId))
        : cartLines;

    if (matchingLines.length === 0) continue;

    const matchingSubtotal = matchingLines.reduce((sum, l) => sum + l.lineTotal, 0);

    if (camp.campaignType === 'LOYALTY_COUNT') {
      const trigger = camp.triggerWashCount ?? 5;
      // Örn: 5 yıkama tamamladıysa 6. yıkamada tetiklenir (washCount > 0 && washCount % trigger === 0)
      if (trigger > 0 && currentWashCount > 0 && currentWashCount % trigger === 0) {
        const discount = Math.round((matchingSubtotal * camp.discountValue) / 100);
        if (discount > 0) {
          results.push({
            campaignId: camp.id,
            name: camp.name,
            campaignType: camp.campaignType,
            description: `${currentWashCount} yıkama tamamlandı — bu yıkamada %${camp.discountValue} indirim hakkı!`,
            discountAmount: discount,
          });
        }
      }
    } else if (camp.campaignType === 'DISCOUNT_PERCENT') {
      const discount = Math.round((matchingSubtotal * camp.discountValue) / 100);
      if (discount > 0) {
        results.push({
          campaignId: camp.id,
          name: camp.name,
          campaignType: camp.campaignType,
          description: `%${camp.discountValue} indirim (-${discount} TL)`,
          discountAmount: discount,
        });
      }
    } else if (camp.campaignType === 'DISCOUNT_FIXED') {
      const discount = Math.min(camp.discountValue, subtotal);
      if (discount > 0) {
        results.push({
          campaignId: camp.id,
          name: camp.name,
          campaignType: camp.campaignType,
          description: `${discount} TL sabit indirim`,
          discountAmount: discount,
        });
      }
    } else if (camp.campaignType === 'FREE_ITEM') {
      const freeItem = camp.freeItemId ? catalogMap.get(camp.freeItemId) : undefined;
      if (freeItem) {
        results.push({
          campaignId: camp.id,
          name: camp.name,
          campaignType: camp.campaignType,
          description: `Hediye: ${freeItem.name} (Ücretsiz eklenecek)`,
          discountAmount: 0,
          freeItemId: freeItem.id,
          freeItemName: freeItem.name,
        });
      }
    }
  }

  return results;
}
