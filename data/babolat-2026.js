// Shape, materials, nominal weight and balance come from Babolat's product pages.
// Skill, play style and feel are PadelCompare classifications.
/** @type {Array<[string, string, string, string, string, string, string, number, string, string, string]>} */
const models = [
  ["150176","Air Viper 2.6","air-viper-2.6","tear","advanced","balanced","hard",355,"medium","16K Carbon","X-EVA"],
  ["150179","Technical Viper Soft 3.0","technical-viper-soft-3.0","diamond","advanced","power","medium",365,"high","Soft Carbon","Black EVA"],
  ["150180","Air Veron 2.6","air-veron-2.6","tear","advanced","balanced","medium",355,"medium","Carbon Flex","Black EVA"],
  ["150177","Counter Viper 2.6","counter-viper-2.6","round","advanced","control","hard",365,"high","3K Carbon","X-EVA"],
  ["150185","Counter Vertuo 2.6","counter-vertuo-2.6","round","intermediate","control","soft",350,"medium","Fiberglass","Black EVA"],
  ["150175","Technical Viper 3.0","technical-viper-3.0","diamond","advanced","power","hard",370,"high","3K Carbon","Hard EVA"],
  ["150184","Air Vertuo 2.6","air-vertuo-2.6","tear","intermediate","balanced","soft",345,"medium","Fiberglass","Black EVA"],
  ["150181","Counter Veron 2.6","counter-veron-2.6","round","advanced","control","medium",365,"high","Carbon Flex","Black EVA"],
  ["150183","Technical Veron 3.0","technical-veron-3.0","diamond","advanced","power","medium",360,"high","Carbon Flex","Black EVA"]
];

export const babolat2026 = models.map(([sku, model, handle, shape, skillLevel, playStyle, hardness, weight, balance, faceMaterial, coreMaterial]) => ({
  id: `babolat-${sku}`,
  brand: "Babolat",
  model,
  fullName: `Babolat ${model}`,
  season: 2026,
  shape,
  skillLevel,
  playStyle,
  hardness,
  weight,
  balance,
  sweetSpot: "unknown",
  faceMaterial,
  frameMaterial: "Carbon",
  coreMaterial,
  currentPrice: 0,
  verdict: `Вес по данным Babolat — ${weight} г (±10 г).`,
  whoItFits: "Смотрите характеристики модели на сайте производителя.",
  pros: [],
  cons: [],
  shopName: "Babolat",
  shopUrl: `https://www.babolat.com/gb/${handle}/${sku}.html`,
  image: "BA",
  imageUrl: `/rackets/photos/babolat-${sku}.webp`,
  sku,
  verifiedAt: "2026-11-30"
}));
