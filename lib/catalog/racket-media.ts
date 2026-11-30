import { rackets } from "@/data/rackets.js";

const photoById = new Map(rackets.map((racket) => [racket.id, racket.imageUrl]));

function buildInlinePlaceholder(id: string) {
  const label = id
    .split("-")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2) || "PC";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#201711" />
          <stop offset="55%" stop-color="#8f4a20" />
          <stop offset="100%" stop-color="#d7975b" />
        </linearGradient>
      </defs>
      <rect width="1200" height="1600" rx="72" fill="url(#bg)" />
      <rect x="94" y="94" width="1012" height="1412" rx="56" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.14)" />
      <text x="600" y="730" text-anchor="middle" font-family="Arial, sans-serif" font-size="220" font-weight="700" fill="#fff8f0">${label}</text>
      <text x="600" y="980" text-anchor="middle" font-family="Arial, sans-serif" font-size="54" letter-spacing="8" fill="rgba(255,248,240,0.72)">PADELCOMPARE</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function getRacketImageUrl(id: string) {
  return photoById.get(id) ?? buildInlinePlaceholder(id);
}

export function getRacketImageAlt(fullName: string) {
  return `${fullName} racket image`;
}
