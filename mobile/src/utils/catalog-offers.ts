import type { CatalogRacket } from "@/types/catalog";
import { getOfferCheckTime, getOfferStatus, OFFER_MAX_AGE_MS } from "@/utils/offer-policy";

export function pruneCatalogOffers(catalog: CatalogRacket[], now = Date.now()) {
  let changed = false;
  const next = catalog.map((racket) => {
    const offers = racket.offers.filter((offer) => getOfferStatus(offer, now) === "live");
    const currentPrice = offers[0]?.price ?? 0;
    if (offers.length === racket.offers.length && currentPrice === racket.currentPrice) return racket;
    changed = true;
    return { ...racket, offers, currentPrice };
  });
  return changed ? next : catalog;
}

export function nextCatalogOfferExpiry(catalog: CatalogRacket[]) {
  let expiry = Infinity;
  for (const racket of catalog) {
    for (const offer of racket.offers) {
      const checkedAt = getOfferCheckTime(offer.lastCheckedAt);
      if (Number.isFinite(checkedAt)) expiry = Math.min(expiry, checkedAt + OFFER_MAX_AGE_MS);
    }
  }
  return expiry;
}
