// Materials of WoW Forever recipes (src/data/wow-forever-reagents.json, made from the game's
// data tables by scripts/wow-reagents.mjs), who has how many, and what they cost.
// Shared with the website (scripts/sync-web-toolbox.py copies this file); only the launcher
// knows your characters and prices: it registers useMarket (store/useWow.js).

let data = null

/** The recipe table, once loaded. */
export const matsNow = () => data

export async function loadMats() {
  return data || (data = (await import('./wow-forever-reagents.json')).default)
}

/**
 * What one recipe needs: [{ id, n }]. The id as saved: > 0 the item it makes, < 0 its spell.
 */
export function matsOf(d, id) {
  if (!d || !id) return []
  const spell = id > 0 ? d.made?.[id] : -id
  const text = spell && d.spells?.[spell]
  if (!text) return []
  return text.split(',').map(x => { const [i, n] = x.split('*'); return { id: Number(i), n: Number(n) || 1 } }).filter(x => x.id > 0)
}

/** Bags and bank of a character -> { [item]: count }. */
export function countsOf(p) {
  const out = {}
  for (const text of [p?.inv, p?.bank]) {
    for (const x of String(text || '').split(' ')) {
      const [id, n] = x.split(':')
      if (Number(id) > 0) out[id] = (out[id] || 0) + (Number(n) || 1)
    }
  }
  return out
}

/**
 * What a vendor asks for one item: a vendor you opened in the game (exact, with who and where),
 * else the list price of the usual trade goods. -> { p (per purchase), q, each, n?, z?, seen } | null
 */
export function vendorOf(d, market, id) {
  const seen = market?.vendor?.[id]
  if (seen) return { ...seen, each: seen.p / (seen.q || 1), seen: true }
  const list = d?.vendor?.[id]
  if (list && list[0] > 0) return { p: list[0], q: list[1] || 1, each: list[0] / (list[1] || 1), seen: false }
  return null
}

/** The last auction price of an item: { each, at } | null. */
export function auctionOf(market, id) {
  const x = market?.ah?.[id]
  return x ? { each: x[0], at: x[1] } : null
}

/** How often a recipe can be made from these counts (0 = not now). */
export function craftable(mats, counts) {
  if (!mats.length) return 0
  return Math.min(...mats.map(m => Math.floor((counts[m.id] || 0) / m.n)))
}

// the launcher's characters and prices (null on the website)
let marketHook = () => null
/** store/useWow.js: () => { own: [characters], vendor, ah } */
export function setMarketHook(h) { marketHook = h }
export function useMarket() { return marketHook() }
