/**
 * Malzeme satırındaki baştaki miktarı porsiyon çarpanına göre ölçekler.
 * Sayı yoksa metni aynen bırakır; yalnızca baştaki sayıyı değiştirir.
 */

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
  '⅕': 0.2,
  '⅖': 0.4,
  '⅗': 0.6,
  '⅘': 0.8,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
}

const NICE_FRACTIONS: ReadonlyArray<{ value: number; text: string }> = [
  { value: 0.125, text: '⅛' },
  { value: 0.25, text: '¼' },
  { value: 1 / 3, text: '⅓' },
  { value: 0.375, text: '⅜' },
  { value: 0.5, text: '½' },
  { value: 0.625, text: '⅝' },
  { value: 2 / 3, text: '⅔' },
  { value: 0.75, text: '¾' },
  { value: 0.875, text: '⅞' },
]

const FRAC_TOLERANCE = 0.02

/** Ondalık / tam sayı parçası (virgül veya nokta) */
const NUM = String.raw`\d+(?:[.,]\d+)?`
/** Unicode kesir karakterleri */
const UFRAC = Object.keys(UNICODE_FRACTIONS).join('')

export interface ScaledIngredient {
  amount: string | null
  name: string
}

function parseDecimal(raw: string): number {
  return Number.parseFloat(raw.replace(',', '.'))
}

function formatQuantity(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n)
  if (n === 0) return '0'

  const whole = Math.floor(n + 1e-9)
  const frac = n - whole

  if (frac < FRAC_TOLERANCE) {
    return String(whole)
  }

  for (const { value, text } of NICE_FRACTIONS) {
    if (Math.abs(frac - value) <= FRAC_TOLERANCE) {
      return whole > 0 ? `${whole}${text}` : text
    }
  }

  // Küçük değerler (<1) için de nice fraction dene
  if (whole === 0) {
    for (const { value, text } of NICE_FRACTIONS) {
      if (Math.abs(n - value) <= FRAC_TOLERANCE) return text
    }
  }

  // En fazla 2 ondalık; gereksiz sıfırları at; Türkçe virgül
  const rounded = Math.round(n * 100) / 100
  const asFixed = rounded.toFixed(2).replace(/\.?0+$/, '')
  return asFixed.replace('.', ',')
}

interface ParsedLead {
  value: number
  /** Aralık ise ikinci uç */
  valueTo?: number
  rest: string
  raw: string
}

function parseLeadingQuantity(text: string): ParsedLead | null {
  const trimmed = text.trimStart()
  if (trimmed === '') return null

  // Aralık: 2-3, 2 – 3, 1,5-2
  {
    const m = trimmed.match(
      new RegExp(`^(${NUM})\\s*[-–—]\\s*(${NUM})(?=\\s|$|[\\p{L}])`, 'u'),
    )
    if (m) {
      return {
        value: parseDecimal(m[1]),
        valueTo: parseDecimal(m[2]),
        rest: trimmed.slice(m[0].length),
        raw: m[0],
      }
    }
  }

  // Karışık: 1 1/2 veya 1½
  {
    const m = trimmed.match(
      new RegExp(`^(\\d+)\\s+(\\d+)\\s*/\\s*(\\d+)(?=\\s|$|[\\p{L}])`, 'u'),
    )
    if (m) {
      const whole = Number.parseInt(m[1], 10)
      const num = Number.parseInt(m[2], 10)
      const den = Number.parseInt(m[3], 10)
      if (den !== 0) {
        return {
          value: whole + num / den,
          rest: trimmed.slice(m[0].length),
          raw: m[0],
        }
      }
    }
    const m2 = trimmed.match(
      new RegExp(`^(\\d+)\\s*([${UFRAC}])(?=\\s|$|[\\p{L}])`, 'u'),
    )
    if (m2) {
      return {
        value: Number.parseInt(m2[1], 10) + UNICODE_FRACTIONS[m2[2]],
        rest: trimmed.slice(m2[0].length),
        raw: m2[0],
      }
    }
  }

  // Basit kesir: 1/2
  {
    const m = trimmed.match(
      new RegExp(`^(\\d+)\\s*/\\s*(\\d+)(?=\\s|$|[\\p{L}])`, 'u'),
    )
    if (m) {
      const den = Number.parseInt(m[2], 10)
      if (den !== 0) {
        return {
          value: Number.parseInt(m[1], 10) / den,
          rest: trimmed.slice(m[0].length),
          raw: m[0],
        }
      }
    }
  }

  // Unicode kesir tek başına
  {
    const m = trimmed.match(new RegExp(`^([${UFRAC}])(?=\\s|$|[\\p{L}])`, 'u'))
    if (m) {
      return {
        value: UNICODE_FRACTIONS[m[1]],
        rest: trimmed.slice(m[0].length),
        raw: m[0],
      }
    }
  }

  // Ondalık / tam: 1,5 veya 500
  {
    const m = trimmed.match(new RegExp(`^(${NUM})(?=\\s|$|[\\p{L}])`, 'u'))
    if (m) {
      return {
        value: parseDecimal(m[1]),
        rest: trimmed.slice(m[0].length),
        raw: m[0],
      }
    }
  }

  return null
}

function scaleParsed(parsed: ParsedLead, factor: number): string {
  const suffix = parsed.rest

  if (parsed.valueTo !== undefined) {
    const a = formatQuantity(parsed.value * factor)
    const b = formatQuantity(parsed.valueTo * factor)
    return `${a}-${b}${suffix}`
  }

  return `${formatQuantity(parsed.value * factor)}${suffix}`
}

function scaleText(text: string, factor: number): string {
  if (!Number.isFinite(factor) || factor <= 0) return text
  if (Math.abs(factor - 1) < 1e-9) return text

  const leadingWs = text.match(/^\s*/)?.[0] ?? ''
  const parsed = parseLeadingQuantity(text)
  if (!parsed) return text

  return leadingWs + scaleParsed(parsed, factor)
}

/**
 * amount varsa onu ölçekler; boşsa ve name sayı ile başlıyorsa name'i ölçekler.
 */
export function scaleIngredientAmount(
  amount: string | null | undefined,
  name: string,
  factor: number,
): ScaledIngredient {
  const amt = amount == null ? null : String(amount)
  const nm = name ?? ''

  if (!Number.isFinite(factor) || factor <= 0) {
    return { amount: amt, name: nm }
  }

  if (amt !== null && amt.trim() !== '') {
    return { amount: scaleText(amt, factor), name: nm }
  }

  // amount boş: name başındaki sayı
  if (nm.trim() !== '' && parseLeadingQuantity(nm)) {
    return { amount: null, name: scaleText(nm, factor) }
  }

  return { amount: amt, name: nm }
}

/** Test / UI için tek satır metin ölçekleme (amount alanı gibi). */
export function scaleAmountString(text: string, factor: number): string {
  return scaleText(text, factor)
}
