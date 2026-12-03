export const OFFER_MAX_AGE_MS = 48 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;

type OfferCheck = {
  currency: string;
  availability: string;
  lastCheckedAt?: Date | string | null;
};

export function getOfferCheckTime(value: OfferCheck["lastCheckedAt"]) {
  return value instanceof Date ? value.getTime() : value ? Date.parse(value) : NaN;
}

export function isFreshOfferCheck(value: OfferCheck["lastCheckedAt"], now = Date.now()) {
  const age = now - getOfferCheckTime(value);
  return age >= -CLOCK_SKEW_MS && age < OFFER_MAX_AGE_MS;
}

export function getOfferStatus(offer: OfferCheck, now = Date.now()) {
  if (offer.currency !== "EUR") return "unsupported_currency";
  if (!["in_stock", "limited", "preorder"].includes(offer.availability)) return "unavailable";
  return isFreshOfferCheck(offer.lastCheckedAt, now) ? "live" : "stale";
}
