import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { debtService, type PodiumRow } from '../services/debtService'

const euros = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

/** undefined : chargement ; null : indisponible (on n'affiche rien plutôt qu'un faux podium). */
function usePodium() {
  const { user } = useAuth()
  const [rows, setRows] = useState<PodiumRow[] | null | undefined>(undefined)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return setRows(null)
    let actif = true
    setRows(undefined)
    debtService.getPodium().then(r => { if (actif) setRows(r) })
    return () => { actif = false }
  }, [userId])

  return rows
}

// Capsules : reflet, clair, ombre, bord, encre
const OR = ['#fff3bf', '#f6c945', '#d99a16', '#9a6204', '#7a4a00']
const ARGENT = ['#ffffff', '#d5dbe5', '#a3adbd', '#6b7688', '#434d5e']
const BRONZE = ['#ffe1c7', '#e0a070', '#b8703d', '#7d431c', '#5f2f10']
const VIDE = ['#f1f3f7', '#d5dae3', '#b9c0cd', '#97a0b0', '#8089a0']

const MOTIFS = {
  1: 'M13 17 L23 8 V49',
  2: 'M9 19 C9 11 14 7 20 7 C27 7 32 12 32 18 C32 28 12 36 9 49 H33',
  3: 'M10 13 C12 9 16 7 20 7 C27 7 31 11 31 17 C31 23 26 27 19 27 C27 27 33 31 33 38 C33 45 27 49 20 49 C14 49 10 46 8 42',
  etoile: 'M20 15 L24.4 24 L34.3 25.4 L27.2 32.4 L28.9 42.2 L20 37.6 L11.1 42.2 L12.8 32.4 L5.7 25.4 L15.6 24 Z',
}

const DENTS = 21
const point = (cx: number, cy: number, r: number, a: number) =>
  `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`

function Capsule({ cx, cy, r, motif, tons }: { cx: number; cy: number; r: number; motif: keyof typeof MOTIFS; tons: string[] }) {
  const [reflet, clair, ombre, bord, encre] = tons
  const id = `capsule-${motif}`
  const e = r / 38
  const contour = Array.from({ length: DENTS * 12 }, (_, i) => {
    const a = (2 * Math.PI * i) / (DENTS * 12)
    return point(cx, cy, r * (1 + 0.055 * Math.cos(DENTS * a)), a)
  }).join(' L')
  const stries = Array.from({ length: DENTS }, (_, i) => {
    const a = (2 * Math.PI * (i + 0.5)) / DENTS
    return `M${point(cx, cy, r * 0.83, a)} L${point(cx, cy, r * 0.95, a)}`
  }).join(' ')
  const trait = { d: MOTIFS[motif], fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  const place = (dy: number) => `translate(${cx - 20 * e} ${cy - 28 * e + dy}) scale(${e})`

  return (
    <g>
      <defs>
        <linearGradient id={`${id}-m`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={reflet} /><stop offset="0.35" stopColor={clair} /><stop offset="0.55" stopColor={reflet} />
          <stop offset="0.8" stopColor={ombre} /><stop offset="1" stopColor={bord} />
        </linearGradient>
        <linearGradient id={`${id}-r`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={bord} /><stop offset="1" stopColor={reflet} />
        </linearGradient>
        <radialGradient id={`${id}-f`} cx="0.36" cy="0.28" r="0.85">
          <stop offset="0" stopColor={reflet} /><stop offset="0.5" stopColor={clair} /><stop offset="1" stopColor={ombre} />
        </radialGradient>
      </defs>
      <path d={`M${contour} Z`} fill={`url(#${id}-m)`} />
      <path d={stries} stroke={bord} strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
      <circle cx={cx} cy={cy} r={r * 0.79} fill={`url(#${id}-r)`} />
      <circle cx={cx} cy={cy} r={r * 0.74} fill={`url(#${id}-f)`} />
      <path {...trait} transform={place(1.4)} stroke={reflet} strokeWidth="7.5" />
      <path {...trait} transform={place(0)} stroke={encre} strokeWidth="7" />
      <path
        d={`M${cx - r * 0.56} ${cy - r * 0.2} A${r * 0.6} ${r * 0.6} 0 0 1 ${cx - r * 0.05} ${cy - r * 0.6}`}
        stroke="#ffffff" strokeWidth={r * 0.08} strokeLinecap="round" fill="none" opacity="0.75"
      />
    </g>
  )
}

// Marches, dans un dessin de 390 × 336 ; `texte` est la hauteur du pseudo
const MARCHES = [
  { rang: 1, x: 126, l: 138, h: 128, biais: [10, 10], capsule: { cx: 195, cy: 122, r: 45 }, tons: OR, texte: 196 },
  { rang: 2, x: 18, l: 112, h: 92, biais: [14, 0], capsule: { cx: 78, cy: 170, r: 33 }, tons: ARGENT, texte: 232 },
  { rang: 3, x: 260, l: 112, h: 72, biais: [0, 14], capsule: { cx: 312, cy: 190, r: 33 }, tons: BRONZE, texte: 246 },
] as const

const CONFETTIS: [number, number, number, string][] = [
  [38, 64, 20, '#f2750a'], [62, 36, -30, '#f6c945'], [104, 84, 45, '#10182a'], [126, 56, 15, '#f8ba6d'],
  [258, 58, -20, '#f2750a'], [290, 74, 35, '#f6c945'], [328, 40, -45, '#10182a'], [352, 82, 10, '#f8ba6d'],
  [20, 120, -15, '#f6c945'], [372, 130, 30, '#f2750a'], [86, 120, 70, '#f8ba6d'], [304, 118, -60, '#22315c'],
]

const SOL = 304
const pc = (n: number, total: number) => `${(n / total) * 100}%`

/** Accueil : les 3 plus gros payeurs de l'année, visible par les membres connectés. */
export function Podium() {
  const rows = usePodium()
  if (rows === null) return null
  const annee = new Date().getFullYear()

  return (
    <section aria-label={`Podium ${annee}`} className="w-full max-w-[390px] mx-auto pb-2">
      <h2 className="text-2xl font-bold text-[#10182a] text-center">Podium {annee}</h2>
      {rows === undefined ? <div className="skeleton w-full rounded-xl" style={{ aspectRatio: '390 / 304' }} /> : (
        <DessinPodium rows={rows} />
      )}
    </section>
  )
}

function DessinPodium({ rows }: { rows: PodiumRow[] }) {
  const gagnants = rows.filter(r => r.rang <= 3)

  return (
    <>
      <div className="relative w-full" style={{ aspectRatio: '390 / 304', containerType: 'inline-size' }}>
        <svg viewBox="0 20 390 304" aria-hidden="true" className="absolute inset-0 w-full h-full">
          <defs>
            <linearGradient id="podium-dessus" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4d86" /><stop offset="1" stopColor="#5a70b4" /></linearGradient>
            <linearGradient id="podium-face1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b3d78" /><stop offset="1" stopColor="#10182a" /></linearGradient>
            <linearGradient id="podium-face2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22315c" /><stop offset="1" stopColor="#0c1322" /></linearGradient>
            <linearGradient id="podium-face3" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22315c" /><stop offset="1" stopColor="#0c1322" /></linearGradient>
            <radialGradient id="podium-halo"><stop offset="0" stopColor="#ffd97a" stopOpacity="0.6" /><stop offset="1" stopColor="#ffd97a" stopOpacity="0" /></radialGradient>
            <radialGradient id="podium-ombre"><stop offset="0" stopColor="#10182a" stopOpacity="0.35" /><stop offset="1" stopColor="#10182a" stopOpacity="0" /></radialGradient>
          </defs>
          {gagnants.length > 0 && (
            <>
              <circle cx="195" cy="124" r="92" fill="url(#podium-halo)" />
              {CONFETTIS.map(([x, y, a, c], i) => (
                <rect key={i} x={x} y={y} width={i % 3 ? 9 : 6} height={i % 3 ? 4 : 6} rx="1.2" transform={`rotate(${a} ${x} ${y})`} fill={c} />
              ))}
            </>
          )}
          <ellipse cx="195" cy={SOL + 2} rx="194" ry="16" fill="url(#podium-ombre)" />
          {[...MARCHES].reverse().map(({ rang, x, l, h, biais: [g, d], capsule, tons }) => {
            const y = SOL - h
            return (
              <g key={rang}>
                <polygon points={`${x},${y} ${x + g},${y - 16} ${x + l - d},${y - 16} ${x + l},${y}`} fill="url(#podium-dessus)" />
                <rect x={x} y={y} width={l} height={h} fill={`url(#podium-face${rang})`} />
                <rect x={x} y={y} width={l} height="1.5" fill="#8ea0d6" opacity="0.8" />
                <Capsule {...capsule} motif={rang} tons={gagnants[rang - 1] ? [...tons] : VIDE} />
              </g>
            )
          })}
        </svg>
        <ol>
          {gagnants.map(({ rang, username, total }, i) => {
            const { x, l, texte } = MARCHES[i]!
            const premier = i === 0
            // cqw : le texte rétrécit avec le dessin sur les petits écrans
            const taille = (px: number) => ({ fontSize: `min(${px}px, ${(px / 3.58).toFixed(2)}cqw)` })
            return (
              <li key={rang} className="absolute px-1 text-center" style={{ left: pc(x, 390), width: pc(l, 390), top: pc(texte - 20, 304) }}>
                <span className="block truncate font-semibold leading-[1.33] text-white" style={taille(premier ? 18 : 15)}>{username}</span>
                <span className={`block whitespace-nowrap font-extrabold leading-[1.33] tracking-tight tabular-nums ${premier ? 'text-[#ffd97a]' : 'text-white'}`} style={taille(premier ? 22 : 16)}>{euros(total)}</span>
              </li>
            )
          })}
        </ol>
      </div>
      {gagnants.length === 0 && (
        <p className="text-center text-sm font-medium text-gray-600">Le premier paiement validé ouvre le classement</p>
      )}
    </>
  )
}

/** Paramètres : ce que la personne connectée a payé cette année, membre ou popotier. */
export function MonTotal() {
  const rows = usePodium()
  if (rows === null) return null
  const total = rows?.find(r => r.moi)?.total ?? 0

  return (
    <div className="flex items-center gap-3 rounded-xl p-4 text-white" style={{ background: 'linear-gradient(160deg, #2b3d78, #10182a 70%)' }}>
      <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="flex-shrink-0">
        <Capsule cx={24} cy={24} r={22} motif="etoile" tons={OR} />
      </svg>
      <div className="flex-1 min-w-0">
        <p className="font-semibold whitespace-nowrap">Mon total {new Date().getFullYear()}</p>
        <p className="text-sm text-[#d8def0]">Payé depuis le 1er janvier</p>
      </div>
      <p className="text-xl font-extrabold tracking-tight tabular-nums whitespace-nowrap text-[#ffd97a]">{rows ? euros(total) : '…'}</p>
    </div>
  )
}
