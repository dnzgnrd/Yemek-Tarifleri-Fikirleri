import {
  BLOB_RADII,
  TILE_ROTATIONS,
  categoryBgClass,
  getCategoryTheme,
} from '@/lib/categoryTheme'

interface CategoryTileProps {
  slug: string
  name: string
  categoryId: number
  index: number
  selected?: boolean
  onSelect: (slug: string) => void
}

export function CategoryTile({
  slug,
  name,
  categoryId,
  index,
  selected = false,
  onSelect,
}: CategoryTileProps) {
  const theme = getCategoryTheme(slug, categoryId, name)
  const Icon = theme.icon
  const radius = BLOB_RADII[index % BLOB_RADII.length]
  const tilt = TILE_ROTATIONS[index % TILE_ROTATIONS.length]
  // Uzun tek kelime (Atıştırmalıklar vb.): tek satırda sığması için punto biraz düşer
  const longLabel = name.length > 11

  return (
    <button
      type="button"
      aria-pressed={selected}
      title={name}
      onClick={() => onSelect(slug)}
      className={[
        'flex shrink-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-ink',
        'transition duration-200 ease-out motion-safe:hover:scale-[1.02] motion-safe:hover:rotate-0',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
        categoryBgClass(theme.bg),
        selected ? 'shadow-[inset_0_0_0_3px_#4A2A2F]' : '',
      ].join(' ')}
      style={{
        width: 'clamp(108px, 15svh, 148px)',
        height: 'clamp(96px, 14svh, 136px)',
        borderRadius: radius,
        transform: `rotate(${tilt}deg)`,
      }}
    >
      <Icon
        size={48}
        className="size-[36%] max-h-[36%] max-w-[36%] shrink-0"
      />
      <span
        className={[
          'w-full max-w-full whitespace-nowrap text-center font-extrabold leading-none',
          longLabel ? 'tracking-tight' : '',
        ].join(' ')}
        style={{
          fontSize: longLabel
            ? 'clamp(12px, 1.7svh, 14px)'
            : 'clamp(14px, 2svh, 16px)',
        }}
      >
        {name}
      </span>
    </button>
  )
}
