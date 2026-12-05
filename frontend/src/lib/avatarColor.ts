const AVATAR_COLORS = [
  'bg-peach',
  'bg-bubblegum',
  'bg-mint',
  'bg-sky',
  'bg-butter',
  'bg-lilac',
] as const

export function avatarColorClass(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? AVATAR_COLORS[0]
}

export function avatarInitial(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '?'
  return trimmed.charAt(0).toLocaleUpperCase('tr-TR')
}
