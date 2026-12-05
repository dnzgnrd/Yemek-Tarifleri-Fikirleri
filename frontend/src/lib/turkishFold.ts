/** Türkçe karakterleri uzunluk koruyarak düzleştir (toLowerCase kullanma). */
const FOLD_MAP: Record<string, string> = {
  İ: 'i',
  I: 'i',
  ı: 'i',
  Ş: 's',
  ş: 's',
  Ğ: 'g',
  ğ: 'g',
  Ü: 'u',
  ü: 'u',
  Ö: 'o',
  ö: 'o',
  Ç: 'c',
  ç: 'c',
}

export function turkishFold(input: string): string {
  let out = ''
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    const mapped = FOLD_MAP[ch]
    if (mapped !== undefined) {
      out += mapped
      continue
    }
    if (ch >= 'A' && ch <= 'Z') {
      out += String.fromCharCode(ch.charCodeAt(0) + 32)
      continue
    }
    out += ch
  }
  return out
}

/** Düzleştirilmiş metinde substring; indeksler orijinalle birebir. */
export function findFoldSubstringRange(
  original: string,
  query: string,
): { start: number; end: number } | null {
  const fq = turkishFold(query.trim())
  if (!fq) return null
  const folded = turkishFold(original)
  const start = folded.indexOf(fq)
  if (start < 0) return null
  return { start, end: start + fq.length }
}

/** Kategori: herhangi bir kelimenin BAŞI yazılanla eşleşir. */
export function categoryNameMatches(name: string, query: string): boolean {
  const fq = turkishFold(query.trim())
  if (!fq) return false
  const folded = turkishFold(name)
  return folded.split(/\s+/).some((word) => word.startsWith(fq))
}

/** Kelime başı eşleşmesinin orijinaldeki aralığı (vurgu için). */
export function findCategoryWordMatchRange(
  name: string,
  query: string,
): { start: number; end: number } | null {
  const fq = turkishFold(query.trim())
  if (!fq) return null
  const folded = turkishFold(name)
  let offset = 0
  for (const word of folded.split(/(\s+)/)) {
    if (!/^\s+$/.test(word) && word.startsWith(fq)) {
      return { start: offset, end: offset + fq.length }
    }
    offset += word.length
  }
  return null
}
