import type { FieldErrors, FieldValues } from 'react-hook-form'

const FIELD_ORDER = [
  'title',
  'description',
  'author_name',
  'category_id',
  'difficulty',
  'prep_minutes',
  'cook_minutes',
  'servings',
  'cover',
  'video',
  'ingredients',
  'steps',
] as const

const FIELD_ELEMENT_ID: Record<string, string> = {
  title: 'title',
  description: 'description',
  author_name: 'author_name',
  category_id: 'category-label',
  difficulty: 'difficulty-label',
  prep_minutes: 'prep_minutes',
  cook_minutes: 'cook_minutes',
  servings: 'servings',
  cover: 'cover-field',
  video: 'video-field',
  ingredients: 'ingredients-field',
  steps: 'steps-field',
}

function firstErrorKey(errors: FieldErrors<FieldValues>): string | null {
  for (const key of FIELD_ORDER) {
    if (errors[key]) return key
  }
  for (const key of Object.keys(errors)) {
    if (key !== 'root' && errors[key]) return key
  }
  return null
}

/** İlk hatalı forma kaydırır ve mümkünse odaklar. */
export function scrollToFirstFormError(errors: FieldErrors<FieldValues>): void {
  const key = firstErrorKey(errors)
  if (!key) return

  const elementId = FIELD_ELEMENT_ID[key] ?? key
  const el = document.getElementById(elementId)
  if (!el) return

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({
    behavior: reduce ? 'auto' : 'smooth',
    block: 'center',
  })

  window.setTimeout(
    () => {
      if (el instanceof HTMLElement) {
        const focusable =
          el.matches('input, textarea, button, select, [tabindex]')
            ? el
            : el.querySelector<HTMLElement>(
                'input:not([type="hidden"]), textarea, button, select, [tabindex]:not([tabindex="-1"])',
              )
        focusable?.focus({ preventScroll: true })
      }
    },
    reduce ? 0 : 350,
  )
}
