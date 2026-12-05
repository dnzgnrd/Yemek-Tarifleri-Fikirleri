interface IconProps {
  size?: number
  className?: string
}

export function Donut({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="29" fill="#E3A862" />
      <circle cx="32" cy="32" r="24" fill="#F58BA6" />
      <circle cx="32" cy="32" r="8" fill="#FFF4EC" />
      <rect x="16" y="22" width="7" height="3" rx="1.5" fill="#fff" />
      <rect x="40" y="16" width="7" height="3" rx="1.5" fill="#FFC857" />
      <rect x="42" y="42" width="7" height="3" rx="1.5" fill="#fff" />
      <rect x="18" y="42" width="7" height="3" rx="1.5" fill="#8EA7E9" />
    </svg>
  )
}

export function Bowl({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 6c-4 5 4 8 0 14M38 6c-4 5 4 8 0 14"
        stroke="#4A2A2F"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M8 28h48c0 16-10 26-24 26S8 44 8 28z" fill="#E8795A" />
      <ellipse cx="32" cy="28" rx="24" ry="5" fill="#FFC857" />
    </svg>
  )
}

export function PizzaSlice({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <path d="M32 58L8 16c14-8 34-8 48 0z" fill="#FFC857" />
      <path
        d="M8 16c14-8 34-8 48 0"
        stroke="#D98B3A"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="26" cy="28" r="5" fill="#D6385A" />
      <circle cx="40" cy="29" r="5" fill="#D6385A" />
      <circle cx="33" cy="43" r="4" fill="#D6385A" />
    </svg>
  )
}

export function Cupcake({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 36h32l-5 20H21z" fill="#8EA7E9" />
      <path
        d="M13 38c-4-10 4-17 11-17 0-9 16-9 16 0 7 0 15 7 11 17z"
        fill="#F58BA6"
      />
      <circle cx="32" cy="9" r="4" fill="#D6385A" />
    </svg>
  )
}

interface CookieProps extends IconProps {
  filled?: boolean
}

export function Cookie({ size = 64, className, filled = true }: CookieProps) {
  if (!filled) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        className={className}
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="25"
          stroke="#E3A862"
          strokeWidth="3"
          fill="none"
        />
        <circle cx="23" cy="25" r="4" stroke="#E3A862" strokeWidth="2" fill="none" />
        <circle cx="40" cy="22" r="3.5" stroke="#E3A862" strokeWidth="2" fill="none" />
        <circle cx="42" cy="38" r="4" stroke="#E3A862" strokeWidth="2" fill="none" />
        <circle cx="26" cy="42" r="3.5" stroke="#E3A862" strokeWidth="2" fill="none" />
      </svg>
    )
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="25" fill="#E3A862" />
      <circle cx="23" cy="25" r="4" fill="#6B3A2A" />
      <circle cx="40" cy="22" r="3.5" fill="#6B3A2A" />
      <circle cx="42" cy="38" r="4" fill="#6B3A2A" />
      <circle cx="26" cy="42" r="3.5" fill="#6B3A2A" />
    </svg>
  )
}

export function Leaf({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 52C6 26 24 8 54 10c2 28-14 46-44 42z" fill="#7BC47F" />
      <path
        d="M12 50C26 36 36 26 48 16"
        stroke="#4A2A2F"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function TeaCup({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 6c-3 4 3 6 0 10M32 6c-3 4 3 6 0 10"
        stroke="#4A2A2F"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M10 22h34v14a17 17 0 0 1-34 0z" fill="#8EA7E9" />
      <path
        d="M44 26h4a7 7 0 0 1 0 14h-5"
        stroke="#8EA7E9"
        strokeWidth="5"
        fill="none"
      />
      <rect x="8" y="55" width="38" height="5" rx="2.5" fill="#4A2A2F" />
    </svg>
  )
}

export function Egg({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 38c0-14 12-24 26-22 14 2 22 14 14 28-8 12-40 10-40-6z"
        fill="#fff"
      />
      <circle cx="32" cy="34" r="9" fill="#FFC857" />
    </svg>
  )
}

export function Croissant({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6 40c2-16 14-26 26-26s24 10 26 26c-4 4-8 2-10-2-4 6-10 8-16 8s-12-2-16-8c-2 4-6 6-10 2z"
        fill="#E8A850"
      />
      <path
        d="M22 20l4 22M32 16v28M42 20l-4 22"
        stroke="#C5832F"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Popcorn({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <circle cx="20" cy="24" r="7" fill="#FFF1B8" />
      <circle cx="32" cy="18" r="8" fill="#FFF1B8" />
      <circle cx="44" cy="24" r="7" fill="#FFF1B8" />
      <circle cx="26" cy="27" r="6" fill="#FFE58A" />
      <circle cx="38" cy="27" r="6" fill="#FFE58A" />
      <path d="M16 30h32l-4 28H20z" fill="#D6385A" />
      <path
        d="M25 30l2 28M32 30v28M39 30l-2 28"
        stroke="#fff"
        strokeWidth="3"
      />
    </svg>
  )
}

export function Carrot({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <g transform="rotate(30 32 32)">
        <path
          d="M24 22c0-5 16-5 16 0l-6 34c-.6 3-3.4 3-4 0z"
          fill="#F29A3A"
        />
        <path
          d="M28 30h5M29 40h4"
          stroke="#D9741F"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M32 19c-7-2-9-9-7-14 5 1 8 6 7 14zM32 19c7-2 9-9 7-14-5 1-8 6-7 14z"
          fill="#7BC47F"
        />
      </g>
    </svg>
  )
}

export function Fish({ size = 64, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="28" cy="32" rx="20" ry="13" fill="#F29A6B" />
      <path d="M46 32l14-12v24z" fill="#F29A6B" />
      <circle cx="19" cy="29" r="3" fill="#fff" />
      <circle cx="19" cy="29" r="1.5" fill="#4A2A2F" />
      <path
        d="M30 22c4 4 4 16 0 20"
        stroke="#D9703F"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}
