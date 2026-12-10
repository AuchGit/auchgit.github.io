// One WoW character, everything the AuchAddOn saved (lib/wowChar.js): overview with rested
// experience worked out until now, gear, bags, bank, auctions, professions, reputation,
// quests. Yours in the launcher's "Charaktere", friends' on their profile, also in the app
// (the website has a copy: scripts/sync-web-toolbox.py). Items with Wowhead's tooltips.
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronLeft, ChevronsDownUp, ChevronsUpDown, ExternalLink, Minus, Plus, Search, Shield, Sparkles, Wand2, X } from 'lucide-react'
import { AUCTION_LEFT, DIFFS, STANDINGS, coins, hoursText, itemList, nameOf, questColor, recipeList, restedNow, treePoints } from './wowChar'
import { SLOTS, itemTip, tipNow } from './wowGear'
import { CLASSES } from './toolbox'
import { QUALITY } from './wowItems'
import { decode, loadTalents, talentsNow } from './wowTalents'
import { auctionOf, countsOf, craftable, loadMats, matsNow, matsOf, useMarket, vendorOf } from './wowMats'
import { TipBox } from './Gear'
import Talents from './Talents'

const ICON = name => `https://render.worldofwarcraft.com/eu/icons/56/${name || 'inv_misc_questionmark'}.jpg`
const qColor = it => QUALITY[it?.quality] || QUALITY.COMMON
const WH = lang => (lang === 'de' ? 'https://www.wowhead.com/forever/de' : 'https://www.wowhead.com/forever')

function ago(sec) {
  if (!sec) return ''
  const m = Math.max(0, (Date.now() / 1000 - sec) / 60)
  if (m < 2) return 'gerade eben'
  if (m < 60) return `vor ${Math.round(m)} Min.`
  if (m < 48 * 60) return `vor ${Math.round(m / 60)} Std.`
  return `vor ${Math.round(m / 1440)} Tagen`
}

export function Coins({ c }) {
  const m = coins(c)
  return (
    <span className="tabular-nums">
      {m.g > 0 && <><b className="font-semibold text-amber-300">{m.g}</b><span className="mr-1 text-[10px] text-amber-300/70">g</span></>}
      <b className="font-semibold text-slate-200">{m.s}</b><span className="mr-1 text-[10px] text-slate-300/70">s</span>
      <b className="font-semibold text-orange-300">{m.c}</b><span className="text-[10px] text-orange-300/70">k</span>
    </span>
  )
}

function useTips(ids, lang) {
  const [, tick] = useState(0)
  const key = ids.join(',')
  useEffect(() => {
    let gone = false
    for (const id of ids) if (id && !tipNow(id, lang)) itemTip(id, lang).then(() => !gone && tick(n => n + 1), () => {})
    return () => { gone = true }
  }, [key, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  return ids.map(id => (id ? tipNow(id, lang) : null))
}

function Tip({ tip, lang = 'de' }) {
  const [, tick] = useState(0)
  const id = tip?.id
  useEffect(() => {
    if (!id || tipNow(id, lang)) return undefined
    let gone = false
    itemTip(id, lang).then(() => !gone && tick(n => n + 1), () => {})
    return () => { gone = true }
  }, [id, lang])
  const item = id ? tipNow(id, lang) : null
  if (!tip || typeof document === 'undefined') return null
  const W = window.innerWidth, H = window.innerHeight
  const left = tip.x + 16 + 280 > W ? tip.x - 296 : tip.x + 16
  const top = Math.min(tip.y + 14, H - 220)
  return createPortal(
    <div className="pointer-events-none fixed z-[2000] w-[17.5rem] rounded-lg border border-white/10 bg-ink-950/95 p-2 shadow-lift" style={{ left: Math.max(4, left), top: Math.max(4, top) }}>
      {item ? <TipBox item={item} /> : <div className="text-[12px] text-ink-400">{tip.name || 'Lädt …'}</div>}
    </div>, document.body)
}
const hoverTip = (setTip, id, name) => ({
  onPointerEnter: e => setTip({ id, name, x: e.clientX, y: e.clientY }),
  onPointerMove: e => setTip(t => t && { ...t, x: e.clientX, y: e.clientY }),
  onPointerLeave: () => setTip(null),
})

function ItemGrid({ list, lang, empty }) {
  const items = useTips(list.map(x => x.id), lang)
  const [tip, setTip] = useState(null)
  if (!list.length) return <p className="px-1 text-[12px] text-ink-500">{empty}</p>
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((x, i) => (
        <a key={x.id + ':' + i} href={`${WH(lang)}/item=${x.id}`} target="_blank" rel="noreferrer" {...hoverTip(setTip, x.id)}
          className="relative block h-9 w-9 overflow-hidden rounded-md border-2 bg-black/40" style={{ borderColor: items[i] ? qColor(items[i]) : 'rgba(255,255,255,.1)' }}>
          <img src={ICON(items[i]?.icon)} alt="" className="h-full w-full" loading="lazy" draggable={false} />
          {x.n > 1 && <span className="absolute bottom-0 right-0.5 text-[10px] font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">{x.n}</span>}
        </a>
      ))}
      <Tip tip={tip} lang={lang} />
    </div>
  )
}

function Gear({ p, lang }) {
  const ids = String(p.gear || '').split('.').map(Number)
  const slots = SLOTS.map((s, i) => ({ s, id: ids[i] > 0 ? ids[i] : 0 }))
  const items = useTips(slots.map(x => x.id), lang)
  const [tip, setTip] = useState(null)
  if (!p.gear) return <p className="px-1 text-[12px] text-ink-500">Keine Ausrüstung geteilt.</p>
  return (
    <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
      {slots.map((x, i) => (
        <div key={x.s.id} {...(x.id ? hoverTip(setTip, x.id) : {})}
          className="flex h-8 items-center gap-1.5 rounded-md px-1 hover:bg-white/[0.04]">
          {x.id ? <img src={ICON(items[i]?.icon)} alt="" className="h-6 w-6 shrink-0 rounded border" style={{ borderColor: items[i] ? qColor(items[i]) : 'rgba(255,255,255,.15)' }} loading="lazy" />
            : <span className="h-6 w-6 shrink-0 rounded border border-dashed border-white/10" />}
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[9.5px] uppercase tracking-wider text-ink-500">{x.s.name}</span>
            <span className="block truncate text-[12px]" style={items[i] ? { color: qColor(items[i]) } : undefined}>{x.id ? (items[i]?.name || `Item ${x.id}`) : <span className="text-ink-600">leer</span>}</span>
          </span>
        </div>
      ))}
      <Tip tip={tip} lang={lang} />
    </div>
  )
}

function Bars({ list, kind }) {
  if (!list?.length) return <p className="px-1 text-[12px] text-ink-500">{kind === 'reps' ? 'Kein Ruf geteilt.' : 'Keine Berufe.'}</p>
  return (
    <div className="space-y-1">
      {list.map(x => {
        const st = kind === 'reps' ? STANDINGS[x.s] : null
        const max = kind === 'reps' ? x.m : x.m
        const v = kind === 'reps' ? x.v : x.r
        return (
          <div key={x.n} className="px-1">
            <div className="flex items-baseline gap-2 text-[12px]">
              <span className="min-w-0 flex-1 truncate text-ink-100">{x.n}</span>
              {st && <span className="shrink-0 text-[11px]" style={{ color: st[1] }}>{st[0]}</span>}
              <span className="shrink-0 tabular-nums text-[11px] text-ink-400">{v}/{max}</span>
            </div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <div className="h-full rounded-full" style={{ width: `${max > 0 ? Math.min(100, (v / max) * 100) : 0}%`, background: st ? st[1] : '#8f82ff' }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Auctions({ p, lang }) {
  const list = p.auctions || []
  const items = useTips(list.map(a => a.id), lang)
  const [tip, setTip] = useState(null)
  if (!list.length) return <p className="px-1 text-[12px] text-ink-500">Keine Auktionen{p.auctionsAt ? '' : ' gesehen (im Spiel einmal das Auktionshaus öffnen, Reiter „Auktionen“)'}.</p>
  return (
    <div className="space-y-px">
      {list.map((a, i) => (
        <a key={i} href={`${WH(lang)}/item=${a.id}`} target="_blank" rel="noreferrer" {...hoverTip(setTip, a.id)} className="flex h-8 items-center gap-1.5 rounded-md px-1 hover:bg-white/[0.04]">
          <img src={ICON(items[i]?.icon)} alt="" className="h-6 w-6 shrink-0 rounded border" style={{ borderColor: items[i] ? qColor(items[i]) : 'rgba(255,255,255,.15)' }} loading="lazy" />
          <span className="min-w-0 flex-1 truncate text-[12px]" style={items[i] ? { color: qColor(items[i]) } : undefined}>{items[i]?.name || `Item ${a.id}`}{a.c > 1 ? ` x${a.c}` : ''}</span>
          {a.s ? <span className="shrink-0 text-[11px] text-emerald-300">verkauft</span> : <span className="shrink-0 text-[10.5px] text-ink-500">{AUCTION_LEFT[a.l] || ''}</span>}
          <span className="w-24 shrink-0 text-right text-[11.5px]"><Coins c={a.b} /></span>
        </a>
      ))}
      <Tip tip={tip} lang={lang} />
    </div>
  )
}

/** Does a recipe pass the search and the filters? */
function passes(r, q, diffs, kind) {
  if (q && !r.n.toLowerCase().includes(q) && !r.cat.toLowerCase().includes(q)) return false
  if (diffs.length && !diffs.includes(r.d)) return false
  if (kind === 'item' && !(r.id > 0)) return false
  if (kind === 'spell' && !(r.id < 0)) return false
  return true
}

/** A price in gold, silver, copper, small. */
function Price({ c }) {
  const m = coins(Math.ceil(c))
  const part = (n, unit, color) => <><b className={`font-semibold ${color}`}>{n}</b><span className={`mr-0.5 text-[9.5px] ${color} opacity-70`}>{unit}</span></>
  return (
    <span className="tabular-nums text-[11px]">
      {m.g > 0 && part(m.g, 'g', 'text-amber-300')}{(m.s > 0 || (m.g > 0 && m.c > 0)) && part(m.s, 's', 'text-slate-200')}{(m.c > 0 || (!m.g && !m.s)) && part(m.c, 'k', 'text-orange-300')}
    </span>
  )
}
const coinText = c => { const m = coins(c); return [m.g && `${m.g}g`, m.s && `${m.s}s`, (m.c || (!m.g && !m.s)) && `${m.c}k`].filter(Boolean).join(' ') }

/**
 * What a recipe needs: per material how many, who has them (this character; you or your other
 * characters), what a vendor asks, or the last auction price. ctx from Professions.
 */
function Mats({ list, ctx, lang }) {
  const [times, setTimes] = useState(1)
  const [tip, setTip] = useState(null)
  const items = useTips(list.map(m => m.id), lang)
  const { here, mine, market, d, own, name } = ctx
  // what you still have to get: this character's own (yours), or what you have (a friend's)
  const have = id => (own ? here[id] || 0 : mine ? mine.counts[id] || 0 : here[id] || 0)
  let cost = 0, unpriced = 0, short = 0
  const rows = list.map((m, i) => {
    const need = m.n * times
    const v = vendorOf(d, market, m.id)
    const a = v ? null : auctionOf(market, m.id)
    const miss = Math.max(0, need - have(m.id))
    if (miss) {
      short += miss
      if (v) cost += v.each * miss; else if (a) cost += a.each * miss; else unpriced += miss
    }
    return { m, i, need, v, a, miss }
  })
  const cnt = (n, need) => <span className={`tabular-nums text-[11.5px] ${n >= need ? 'text-emerald-300' : n > 0 ? 'text-amber-300' : 'text-ink-500'}`}>{n}</span>
  const cols = mine ? 'grid-cols-[minmax(0,1fr)_3rem_3.5rem_3.5rem_6.5rem]' : 'grid-cols-[minmax(0,1fr)_3rem_3.5rem_6.5rem]'
  const btn = 'grid h-5 w-5 place-items-center rounded text-ink-400 hover:bg-white/[0.08] hover:text-white disabled:opacity-30'
  return (
    <div className="mb-1 ml-5 mt-0.5 rounded-md bg-black/25 px-1.5 py-1">
      <div className={`grid ${cols} items-center gap-x-2 text-[10px] uppercase tracking-wider text-ink-500`}>
        <span className="flex items-center gap-1 normal-case tracking-normal">
          <button type="button" className={btn} disabled={times <= 1} onClick={() => setTimes(t => Math.max(1, t - 1))} title="Weniger"><Minus size={11} /></button>
          <span className="min-w-[2.2rem] text-center text-[11px] text-ink-200">{times}×</span>
          <button type="button" className={btn} onClick={() => setTimes(t => Math.min(200, t + 1))} title="Mehr"><Plus size={11} /></button>
        </span>
        <span className="text-right">Braucht</span>
        <span className="truncate text-right normal-case tracking-normal" title={name}>{own ? 'Hier' : name}</span>
        {mine && <span className="truncate text-right normal-case tracking-normal" title={mine.who.map(w => `${w.name}: Taschen und Bank`).join('\n')}>{mine.label}</span>}
        <span className="text-right">Preis</span>
      </div>
      {rows.map(({ m, i, need, v, a, miss }) => {
        const it = items[i]
        const per = mine ? mine.who.filter(w => w.counts[m.id]).map(w => `${w.name}: ${w.counts[m.id]}`).join('\n') : ''
        return (
          <div key={m.id} className={`grid ${cols} h-6 items-center gap-x-2`}>
            <a href={`${WH(lang)}/item=${m.id}`} target="_blank" rel="noreferrer" {...hoverTip(setTip, m.id)} className="flex min-w-0 items-center gap-1.5 hover:underline">
              <img src={ICON(it?.icon)} alt="" className="h-4 w-4 shrink-0 rounded-sm border" style={{ borderColor: it ? qColor(it) : 'rgba(255,255,255,.12)' }} loading="lazy" />
              <span className="truncate text-[11.5px]" style={it ? { color: qColor(it) } : undefined}>{it?.name || `Item ${m.id}`}</span>
            </a>
            <span className="text-right tabular-nums text-[11.5px] text-ink-200">{need}</span>
            <span className="text-right">{cnt(here[m.id] || 0, need)}</span>
            {mine && <span className="text-right" title={per || undefined}>{cnt(mine.counts[m.id] || 0, need)}</span>}
            <span className="flex items-baseline justify-end gap-1 whitespace-nowrap">
              {v ? (
                <span title={`${v.q > 1 ? `${v.q} Stück für ${coinText(v.p)}, ` : ''}${v.seen ? `bei ${v.n || 'einem Händler'}${v.z ? `, ${v.z}` : ''}${v.l ? ' (begrenzter Vorrat)' : ''}` : 'Preis des Spiels bei Händlern für Handwerkswaren. Genau, sobald du im Spiel einen Händler öffnest, der es verkauft.'}`}>
                  <Price c={v.each} /> <span className="text-[10px] text-sky-300">Händler</span>
                </span>
              ) : a ? (
                <span className={miss ? '' : 'opacity-50'} title={`Zuletzt im Auktionshaus ${ago(a.at)}, pro Stück`}>
                  <Price c={a.each} /> <span className="text-[10px] text-amber-300/80">AH</span>
                </span>
              ) : <span className="text-[11px] text-ink-600" title="Kein Händler bekannt, kein Auktionspreis (im Spiel das Auktionshaus scannen)">–</span>}
            </span>
          </div>
        )
      })}
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 border-t border-white/[0.06] pt-0.5 text-[11px] text-ink-400">
        {short === 0 ? <span className="text-emerald-300">{own ? 'Alles da.' : mine ? 'Du hast alles.' : 'Alles da.'}</span> : (
          <>
            <span>{own || !mine ? 'Fehlt' : 'Dir fehlen'} {short} Teile{cost > 0 ? ', kaufen ca.' : ''}</span>
            {cost > 0 && <Price c={cost} />}
            {unpriced > 0 && <span className="text-ink-500">({unpriced} ohne Preis)</span>}
          </>
        )}
      </div>
      <Tip tip={tip} lang={lang} />
    </div>
  )
}

function Recipe({ r, it, lang, setTip, ctx }) {
  const [open, setOpen] = useState(false)
  const url = r.id > 0 ? `${WH(lang)}/item=${r.id}` : r.id < 0 ? `${WH(lang)}/spell=${-r.id}` : null
  const diff = DIFFS[r.d]
  const mats = ctx?.d ? matsOf(ctx.d, r.id) : []
  const can = mats.length ? craftable(mats, ctx.here) : 0
  return (
    <div className={open ? 'sm:col-span-2' : ''}>
      <div className="group flex h-7 items-center gap-1.5 rounded-md px-1 hover:bg-white/[0.05]">
        <button type="button" onClick={() => mats.length && setOpen(v => !v)} {...(r.id > 0 ? hoverTip(setTip, r.id, r.n) : {})}
          className={`flex min-w-0 flex-1 items-center gap-1.5 text-left ${mats.length ? '' : 'cursor-default'}`}>
          <span className="h-4 w-[3px] shrink-0 rounded-full" style={{ background: diff ? diff[1] : 'transparent' }} title={diff ? `${diff[0]}: ${diff[2]}` : undefined} />
          {r.id > 0 ? <img src={ICON(it?.icon)} alt="" className="h-5 w-5 shrink-0 rounded border" style={{ borderColor: it ? qColor(it) : 'rgba(255,255,255,.12)' }} loading="lazy" />
            : <span className="grid h-5 w-5 shrink-0 place-items-center rounded border border-white/10 text-brand-300"><Wand2 size={11} /></span>}
          <span className="min-w-0 flex-1 truncate text-[12px]" style={it ? { color: qColor(it) } : undefined}>{r.n}</span>
          {can > 0 && <span className="shrink-0 rounded bg-emerald-400/10 px-1 text-[10.5px] tabular-nums text-emerald-300" title={`${ctx.own ? 'Mit dem, was hier in Taschen und Bank liegt' : `Mit dem, was ${ctx.name} hat`}: ${can}× herstellbar`}>{can}×</span>}
          {mats.length > 0 && <ChevronDown size={12} className={`shrink-0 text-ink-500 transition-transform ${open ? '' : '-rotate-90'}`} />}
        </button>
        {url && <a href={url} target="_blank" rel="noreferrer" title="Auf Wowhead" className="shrink-0 text-ink-600 opacity-0 hover:text-white group-hover:opacity-100"><ExternalLink size={11} /></a>}
      </div>
      {open && mats.length > 0 && <Mats list={mats} ctx={ctx} lang={lang} />}
    </div>
  )
}

/** A profession: its bar, and everything it can make by category (from the game's profession window). */
function Profession({ prof, recipes, lang, filter, fold, ctx }) {
  const [open, setOpen] = useState(false)
  const [shut, setShut] = useState(() => new Set())
  const [tip, setTip] = useState(null)
  const list = recipes || []
  const active = !!(filter.q || filter.diffs.length || filter.kind !== 'all')
  const shown = active ? list.filter(r => passes(r, filter.q, filter.diffs, filter.kind)) : list
  const isOpen = open || (active && shown.length > 0)
  const items = useTips(isOpen ? shown.filter(r => r.id > 0).map(r => r.id) : [], lang)
  const byId = {}
  shown.filter(r => r.id > 0).forEach((r, k) => { byId[r.id] = items[k] })
  // all categories open or shut from above
  useEffect(() => {
    if (!fold) return
    setShut(fold.shut ? new Set(list.map(r => r.cat)) : new Set())
    if (!fold.shut) setOpen(true)
  }, [fold]) // eslint-disable-line react-hooks/exhaustive-deps
  const cats = []
  for (const r of shown) {
    let c = cats.find(x => x.name === r.cat)
    if (!c) cats.push(c = { name: r.cat, list: [] })
    c.list.push(r)
  }
  const flat = cats.length === 1 && !cats[0].name
  const toggle = name => setShut(s => { const n = new Set(s); if (n.has(name)) n.delete(name); else n.add(name); return n })
  return (
    <div className={`rounded-lg bg-white/[0.025] px-2 py-1.5 ${active && !shown.length ? 'opacity-50' : ''}`}>
      <button type="button" onClick={() => setOpen(v => !v)} className="flex w-full items-baseline gap-2 text-left text-[12.5px]">
        <ChevronDown size={13} className={`shrink-0 self-center text-ink-500 transition-transform ${isOpen ? '' : '-rotate-90'}`} />
        <span className="min-w-0 flex-1 truncate font-semibold text-ink-100">{prof.n}</span>
        <span className="shrink-0 text-[11px] text-ink-400">{list.length ? (active ? `${shown.length} von ${list.length}` : `${list.length} Rezepte`) : ''}</span>
        <span className="shrink-0 tabular-nums text-[11.5px] text-ink-300">{prof.r}/{prof.m}</span>
      </button>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-rose-400" style={{ width: `${prof.m > 0 ? Math.min(100, (prof.r / prof.m) * 100) : 0}%` }} />
      </div>
      {isOpen && (
        !list.length ? <p className="mt-1 text-[11.5px] text-ink-500">Rezepte kommen, sobald du im Spiel das Berufsfenster einmal öffnest.</p>
          : !shown.length ? <p className="mt-1 text-[11.5px] text-ink-500">Nichts passt.</p>
            : (
              <div className="mt-1 space-y-0.5">
                {cats.map(c => {
                  const closed = !flat && !active && shut.has(c.name)
                  return (
                    <div key={c.name || '-'}>
                      {!flat && (
                        <button type="button" onClick={() => toggle(c.name)} className="flex h-6 w-full items-center gap-1.5 rounded px-1 text-left text-[11.5px] hover:bg-white/[0.04]">
                          <ChevronDown size={12} className={`shrink-0 text-ink-500 transition-transform ${closed ? '-rotate-90' : ''}`} />
                          <span className="min-w-0 flex-1 truncate font-semibold text-brand-200">{c.name || 'Sonstiges'}</span>
                          <span className="shrink-0 tabular-nums text-[10.5px] text-ink-500">{c.list.length}</span>
                        </button>
                      )}
                      {!closed && (
                        <div className={`grid grid-cols-1 gap-x-3 sm:grid-cols-2 ${flat ? '' : 'pl-3'}`}>
                          {c.list.map((r, k) => <Recipe key={k} r={r} it={r.id > 0 ? byId[r.id] : null} lang={lang} setTip={setTip} ctx={ctx} />)}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
      )}
      <Tip tip={tip} lang={lang} />
    </div>
  )
}

const KINDS = [['all', 'Alle'], ['item', 'Items'], ['spell', 'Verzauberungen']]

function Professions({ p, lang }) {
  const [q, setQ] = useState('')
  const [diffs, setDiffs] = useState([])
  const [kind, setKind] = useState('all')
  const [fold, setFold] = useState(null)
  const [d, setD] = useState(matsNow)
  useEffect(() => { if (!d) loadMats().then(setD, () => {}) }, [d])
  const market = useMarket()
  const ctx = useMemo(() => {
    const here = countsOf(p)
    // the launcher: your characters (on your own: the others; on a friend's: all of yours)
    const chars = market?.own || []
    const own = chars.some(x => x.key === p.key && (x.account || '') === (p.account || ''))
    const others = chars.filter(x => !(x.key === p.key && (x.account || '') === (p.account || '')))
    let mine = null
    if (market && others.length) {
      const counts = {}
      const who = others.map(x => ({ name: nameOf(x), counts: countsOf(x) }))
      for (const w of who) for (const [id, n] of Object.entries(w.counts)) counts[id] = (counts[id] || 0) + n
      mine = { label: own ? 'Twinks' : 'Du', counts, who }
    }
    return { d, here, mine, market, own, name: nameOf(p) }
  }, [p, market, d])
  if (!p.profs?.length) return <p className="px-1 text-[12px] text-ink-500">Keine Berufe.</p>
  const lists = p.profs.map(x => recipeList(p.recipes?.[x.n]))
  const any = lists.some(l => l.length)
  const hasDiff = lists.some(l => l.some(r => r.d))
  const hasSpell = lists.some(l => l.some(r => r.id < 0))
  const filter = { q: q.trim().toLowerCase(), diffs, kind }
  const chip = on => `flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] ${on ? 'bg-white/[0.12] text-white' : 'text-ink-400 hover:bg-white/[0.06] hover:text-ink-200'}`
  return (
    <div className="space-y-1.5">
      {any && (
        <div className="flex flex-wrap items-center gap-1">
          <label className="flex h-6 min-w-[10rem] flex-1 items-center gap-1 rounded-md bg-white/[0.05] px-1.5 focus-within:bg-white/[0.09]">
            <Search size={12} className="shrink-0 text-ink-500" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rezept oder Kategorie suchen …"
              className="min-w-0 flex-1 bg-transparent text-[12px] text-ink-100 outline-none placeholder:text-ink-500" />
            {q && <button type="button" onClick={() => setQ('')} className="text-ink-500 hover:text-white" title="Leeren"><X size={12} /></button>}
          </label>
          {hasDiff && Object.entries(DIFFS).map(([k, [name, color, what]]) => (
            <button key={k} type="button" title={`${name}: ${what}`} className={chip(diffs.includes(k))}
              onClick={() => setDiffs(d => d.includes(k) ? d.filter(x => x !== k) : [...d, k])}>
              <span className="h-2 w-2 rounded-full" style={{ background: color }} />{name}
            </button>
          ))}
          {hasSpell && KINDS.map(([k, name]) => <button key={k} type="button" className={chip(kind === k)} onClick={() => setKind(k)}>{name}</button>)}
          <button type="button" title="Alle Kategorien auf" className={chip(false)} onClick={() => setFold({ shut: false })}><ChevronsUpDown size={12} /></button>
          <button type="button" title="Alle Kategorien zu" className={chip(false)} onClick={() => setFold({ shut: true })}><ChevronsDownUp size={12} /></button>
        </div>
      )}
      {p.profs.map((x, k) => <Profession key={x.n} prof={x} recipes={lists[k]} lang={lang} filter={filter} fold={fold} ctx={ctx} />)}
    </div>
  )
}

/** The character's talents in the trees (read only). */
function TalentTrees({ talents }) {
  const [d, setD] = useState(talentsNow)
  useEffect(() => { if (!d) loadTalents().then(setD) }, [d])
  const build = d && talents ? decode(d, talents) : null
  if (!build) return <p className="px-1 text-[12px] text-ink-500">{talents ? 'Lädt …' : 'Keine Talente geteilt.'}</p>
  return <div className="h-[30rem] overflow-hidden rounded-lg border border-white/[0.06]"><Talents build={build} onChange={() => {}} readOnly compact /></div>
}

function Quests({ p, lang, onWeb }) {
  const zones = []
  for (const q of p.quests || []) {
    const z = q.zone || 'Sonstiges'
    let g = zones.find(x => x.zone === z)
    if (!g) zones.push(g = { zone: z, list: [] })
    g.list.push(q)
  }
  if (!zones.length) return <p className="px-1 text-[12px] text-ink-500">Keine Quests.</p>
  return (
    <div className="space-y-1.5">
      {zones.map(z => (
        <div key={z.zone}>
          <div className="px-1 text-[11px] font-semibold text-brand-200">{z.zone}</div>
          {z.list.map(q => {
            const goals = q.goals || []
            const done = goals.filter(g => g.d).length
            const url = q.id ? `${WH(lang)}/quest=${q.id}` : null
            return (
              <a key={q.id || q.title} href={url || undefined} target="_blank" rel="noreferrer"
                onClick={e => { if (onWeb && url) { e.preventDefault(); onWeb(url) } }}
                className="relative block rounded-md px-1.5 py-0.5 hover:bg-white/[0.05]">
                {q.watched && <span className="absolute inset-y-1 left-0 w-0.5 rounded bg-brand-400" />}
                <div className="flex items-baseline gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-[12px]" style={{ color: questColor(q.level, p.level) }}><span className="tabular-nums opacity-80">[{q.level}]</span> {q.title}</span>
                  <span className={`shrink-0 text-[11px] ${q.done ? 'text-emerald-300' : 'text-ink-500'}`}>{q.done ? 'fertig' : goals.length ? `${done}/${goals.length}` : ''}</span>
                </div>
                {!q.done && goals.length > 0 && <div className="pl-5 text-[11px] leading-snug">{goals.map((g, k) => <div key={k} className={`truncate ${g.d ? 'text-emerald-300/80' : 'text-ink-400'}`}>{g.t}</div>)}</div>}
              </a>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/**
 * p: the character. extra: more for the overview (the launcher's talent plan for your own).
 * onBuild(talents, name) / onChar(p) / onWeb(url): the launcher opens its own tools.
 */
export default function CharSheet({ p, lang = 'de', compact = false, extra = null, onBuild, onChar, onWeb, tabKey = 'wowCharTab' }) {
  const [tab, setTab] = useState(() => { try { return JSON.parse(localStorage.getItem('auch.' + tabKey)) || 'home' } catch { return 'home' } })
  useEffect(() => { try { localStorage.setItem('auch.' + tabKey, JSON.stringify(tab)) } catch { /* full */ } }, [tab, tabKey])
  if (!p) return null
  const cls = CLASSES[p.cls]
  const rest = restedNow(p)
  const xp = p.xpMax ? Math.min(100, (p.xp / p.xpMax) * 100) : 0
  const tabs = [
    ['home', 'Übersicht'], ['gear', 'Ausrüstung', !!p.gear], ['inv', 'Taschen', p.inv != null], ['bank', 'Bank', p.bank != null],
    ['talents', 'Talente', !!p.talents], ['auctions', 'Auktionen', p.auctions != null], ['profs', 'Berufe', !!p.profs?.length], ['reps', 'Ruf', !!p.reps?.length], ['quests', 'Quests', !!p.quests?.length],
  ].filter(t => t[2] !== false)
  const now = tabs.some(t => t[0] === tab) ? tab : 'home'
  const pts = treePoints(p.talents)
  const small = 'inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-white/[0.06] px-1.5 text-[11.5px] text-ink-200 hover:bg-white/[0.11] hover:text-white'

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-2 pt-2">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="truncate text-[15px] font-semibold" style={{ color: cls?.color }}>{nameOf(p)}</span>
          <span className="truncate text-[11.5px] text-ink-400">Stufe {p.level} {cls?.name}{p.realm ? ` · ${p.realm}` : ''}{p.guild ? ` · <${p.guild}>` : ''}</span>
        </div>
        {p.level < 60 && p.xpMax > 0 && (
          <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]" title={`${p.xp} / ${p.xpMax} EP`}>
            {rest && <div className="absolute inset-y-0 rounded-full bg-sky-400/35" style={{ left: `${xp}%`, width: `${Math.min(100 - xp, rest.pct)}%` }} />}
            <div className="relative h-full rounded-full bg-gradient-to-r from-brand-400 to-rose-400" style={{ width: `${xp}%` }} />
          </div>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-400">
          {p.zone && <span className="truncate">{p.zone}</span>}
          {p.money != null && <Coins c={p.money} />}
          {rest && rest.now > 0 && <span className="text-sky-300" title={rest.resting ? 'Im Gasthaus oder in der Stadt ausgeloggt' : 'Draußen ausgeloggt: ein Viertel so schnell'}>Erholt ~{Math.round(rest.pct)} %{rest.full ? ` · voll in ${hoursText(rest.full)}` : ' · voll'}</span>}
          <span className="text-ink-500">Stand {ago(p.at)}</span>
        </div>
      </div>
      <div className="flex shrink-0 gap-0.5 overflow-x-auto px-1.5 py-1">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)}
            className={`h-6 shrink-0 rounded-md px-2 text-[11.5px] ${now === id ? 'bg-white/[0.1] text-white' : 'text-ink-400 hover:bg-white/[0.06] hover:text-white'}`}>{label}</button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {now === 'home' && (
          <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
            <div className="space-y-2">
              {p.talents && (
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-500">Talente</span>
                  <span className="tabular-nums text-ink-100">{pts.join(' / ')}</span>
                  {p.free > 0 && <span className="text-emerald-300">{p.free} frei</span>}
                  {onBuild && <button type="button" className={small} onClick={() => onBuild(p.talents, p.name)}><Sparkles size={12} /> Im Rechner</button>}
                  {onChar && p.gear && <button type="button" className={small} onClick={() => onChar(p)}><Shield size={12} /> Im Planer</button>}
                </div>
              )}
              {p.profs?.length > 0 && <Bars list={p.profs} kind="profs" />}
              {rest && (
                <p className="text-[11.5px] leading-snug text-ink-400">
                  Erholt beim letzten Speichern: {Math.round((p.rested || 0) / p.xpMax * 100)} %, {p.resting ? 'im Gasthaus oder in der Stadt' : 'draußen'}. Jetzt etwa <b className="text-sky-300">{Math.round(rest.pct)} %</b> einer Stufe{rest.full ? `, voll (150 %) in ${hoursText(rest.full)}` : ' (voll)'}
                </p>
              )}
            </div>
            {extra && <div>{extra}</div>}
          </div>
        )}
        {now === 'gear' && <Gear p={p} lang={lang} />}
        {now === 'inv' && <ItemGrid list={itemList(p.inv)} lang={lang} empty="Taschen leer." />}
        {now === 'bank' && (
          <>
            <p className="mb-1 px-1 text-[10.5px] text-ink-500">{p.bankAt ? `Beim letzten Besuch der Bank ${ago(p.bankAt)}` : 'Im Spiel einmal die Bank öffnen.'}</p>
            <ItemGrid list={itemList(p.bank)} lang={lang} empty="Bank leer." />
          </>
        )}
        {now === 'auctions' && <Auctions p={p} lang={lang} />}
        {now === 'profs' && <Professions p={p} lang={lang} />}
        {now === 'talents' && <TalentTrees talents={p.talents} />}
        {now === 'reps' && <Bars list={p.reps} kind="reps" />}
        {now === 'quests' && <Quests p={p} lang={lang} onWeb={onWeb} />}
      </div>
    </div>
  )
}

/** A character as a card (overview of all of them). */
export function CharCard({ p, onOpen }) {
  const cls = CLASSES[p.cls]
  const rest = restedNow(p)
  const pts = treePoints(p.talents)
  return (
    <button type="button" onClick={onOpen} className="group flex flex-col gap-1 rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5 text-left hover:border-white/15 hover:bg-white/[0.05]">
      <div className="flex items-baseline gap-1.5">
        <span className="min-w-0 truncate text-[14px] font-semibold" style={{ color: cls?.color }}>{nameOf(p)}</span>
        <span className="shrink-0 text-[11.5px] text-ink-400">{p.level} {cls?.name}</span>
      </div>
      <div className="flex flex-wrap gap-x-2 text-[11.5px] text-ink-400">
        {p.zone && <span className="truncate">{p.zone}</span>}
        {p.guild && <span className="truncate">&lt;{p.guild}&gt;</span>}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 text-[11.5px]">
        {p.money != null && <Coins c={p.money} />}
        {p.talents && <span className="tabular-nums text-ink-300">{pts.join('/')}</span>}
        {rest && rest.now > 0 && <span className="text-sky-300">Erholt {Math.round(rest.pct)} %</span>}
      </div>
      {p.profs?.length > 0 && <div className="truncate text-[11px] text-ink-500">{p.profs.map(x => `${x.n} ${x.r}`).join(' · ')}</div>}
      <div className="text-[10.5px] text-ink-600">Stand {ago(p.at)}</div>
    </button>
  )
}

/** A friend's (or your) characters from the account: all of them at a glance, a click opens one. */
export function CharList({ rows, lang = 'de', compact = false, empty = null, onWeb }) {
  const [pick, setPick] = useState(null)
  if (!rows?.length) return empty
  const list = rows.map(r => ({ ...r.data, key: r.key })).sort((a, b) => (b.level || 0) - (a.level || 0) || (b.at || 0) - (a.at || 0))
  const p = pick && list.find(x => x.key === pick)
  if (!p) {
    return (
      <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'}`}>
        {list.map(x => <CharCard key={x.key} p={x} onOpen={() => setPick(x.key)} />)}
      </div>
    )
  }
  return (
    <div className="flex min-h-[20rem] flex-col">
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto pb-1">
        <button type="button" onClick={() => setPick(null)} className="flex h-6 shrink-0 items-center gap-1 rounded-md bg-white/[0.06] px-2 text-[11.5px] text-ink-200 hover:bg-white/[0.1]"><ChevronLeft size={12} /> Alle {list.length}</button>
        {list.length > 1 && list.map(x => (
          <button key={x.key} type="button" onClick={() => setPick(x.key)}
            className={`flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] ${x.key === p.key ? 'bg-white/[0.1] text-white' : 'text-ink-400 hover:bg-white/[0.06] hover:text-white'}`}>
            <span className="font-semibold" style={{ color: CLASSES[x.cls]?.color }}>{nameOf(x)}</span><span className="text-ink-500">{x.level}</span>
          </button>
        ))}
      </div>
      <CharSheet p={p} lang={lang} compact={compact} onWeb={onWeb} tabKey="wowFriendTab" />
    </div>
  )
}
