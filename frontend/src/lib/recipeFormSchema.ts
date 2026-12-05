import { z } from 'zod'

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024
export const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const
export const VIDEO_MIME = ['video/mp4', 'video/webm'] as const

const numberFromInput = (min: number, max: number, message: string) =>
  z.preprocess(
    (value) => {
      if (value === '' || value === null || value === undefined) return undefined
      if (typeof value === 'string' || typeof value === 'number') return Number(value)
      return value
    },
    z.number({ error: message }).int(message).min(min, message).max(max, message),
  )

const optionalCover = z
  .custom<File | undefined>((value) => value === undefined || value instanceof File)
  .optional()
  .refine(
    (file) =>
      file === undefined || (IMAGE_MIME as readonly string[]).includes(file.type),
    'Kapak yalnızca jpeg, png veya webp olabilir.',
  )
  .refine(
    (file) => file === undefined || file.size <= IMAGE_MAX_BYTES,
    'Kapak görseli en fazla 5 MB olabilir.',
  )

const requiredCover = z
  .custom<File>((value) => value instanceof File, {
    message: 'Kapak görseli zorunludur.',
  })
  .refine(
    (file) => (IMAGE_MIME as readonly string[]).includes(file.type),
    'Kapak yalnızca jpeg, png veya webp olabilir.',
  )
  .refine((file) => file.size <= IMAGE_MAX_BYTES, 'Kapak görseli en fazla 5 MB olabilir.')

const optionalVideo = z
  .custom<File | undefined>((value) => value === undefined || value instanceof File)
  .optional()
  .refine(
    (file) =>
      file === undefined || (VIDEO_MIME as readonly string[]).includes(file.type),
    'Video yalnızca mp4 veya webm olabilir.',
  )
  .refine(
    (file) => file === undefined || file.size <= VIDEO_MAX_BYTES,
    'Video en fazla 100 MB olabilir.',
  )

const recipeFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Başlık 3-120 karakter olmalı.')
    .max(120, 'Başlık 3-120 karakter olmalı.'),
  description: z
    .string()
    .trim()
    .max(1000, 'Açıklama en fazla 1000 karakter olabilir.'),
  author_name: z
    .string()
    .trim()
    .min(2, 'Yazar adı 2-40 karakter olmalı.')
    .max(40, 'Yazar adı 2-40 karakter olmalı.'),
  category_id: z
    .string()
    .min(1, 'Geçerli bir kategori seçin.')
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1, 'Geçerli bir kategori seçin.'),
  difficulty: z.enum(['kolay', 'orta', 'zor'], {
    error: 'Zorluk kolay, orta veya zor olmalı.',
  }),
  prep_minutes: numberFromInput(0, 1440, 'Hazırlık süresi 0-1440 dakika olmalı.'),
  cook_minutes: numberFromInput(0, 1440, 'Pişirme süresi 0-1440 dakika olmalı.'),
  servings: numberFromInput(1, 100, 'Porsiyon 1-100 arasında olmalı.'),
  ingredients: z
    .array(
      z.object({
        value: z
          .string()
          .trim()
          .min(1, 'Her malzeme 1-200 karakter olmalı.')
          .max(200, 'Her malzeme 1-200 karakter olmalı.'),
      }),
    )
    .min(1, 'Malzeme listesi 1-50 öğe olmalı.')
    .max(50, 'Malzeme listesi 1-50 öğe olmalı.'),
  steps: z
    .array(
      z.object({
        value: z
          .string()
          .trim()
          .min(1, 'Her adım 1-2000 karakter olmalı.')
          .max(2000, 'Her adım 1-2000 karakter olmalı.'),
      }),
    )
    .min(1, 'Adımlar 1-50 öğe olmalı.')
    .max(50, 'Adımlar 1-50 öğe olmalı.'),
  website: z.string().default(''),
  video: optionalVideo,
  cover_rotate: z.union([
    z.literal(0),
    z.literal(90),
    z.literal(180),
    z.literal(270),
  ]).default(0),
})

export const recipeFormSchema = recipeFieldsSchema.extend({
  cover: requiredCover,
})

export const recipeEditFormSchema = recipeFieldsSchema.extend({
  cover: optionalCover,
  remove_video: z.boolean().default(false),
})

export type CoverRotateDegrees = 0 | 90 | 180 | 270

/** @deprecated create için recipeFormSchema kullan */
export type RecipeFormValues = z.output<typeof recipeFormSchema>
export type RecipeFormInput = z.input<typeof recipeFormSchema>
export type RecipeEditFormValues = z.output<typeof recipeEditFormSchema>
export type RecipeEditFormInput = z.input<typeof recipeEditFormSchema>

export function validateCoverFile(file: File): string | null {
  if (!(IMAGE_MIME as readonly string[]).includes(file.type)) {
    return 'Kapak yalnızca jpeg, png veya webp olabilir.'
  }
  if (file.size > IMAGE_MAX_BYTES) {
    return 'Kapak görseli en fazla 5 MB olabilir.'
  }
  return null
}

export function validateVideoFile(file: File): string | null {
  if (!(VIDEO_MIME as readonly string[]).includes(file.type)) {
    return 'Video yalnızca mp4 veya webm olabilir.'
  }
  if (file.size > VIDEO_MAX_BYTES) {
    return 'Video en fazla 100 MB olabilir.'
  }
  return null
}

export function difficultyToForm(
  value: string | null | undefined,
): 'kolay' | 'orta' | 'zor' {
  if (value === 'easy' || value === 'kolay') return 'kolay'
  if (value === 'hard' || value === 'zor') return 'zor'
  return 'orta'
}

export function buildRecipeFormData(
  values: {
    title: string
    description: string
    author_name: string
    category_id: string
    difficulty: string
    prep_minutes: number
    cook_minutes: number
    servings: number
    ingredients: { value: string }[]
    steps: { value: string }[]
    website?: string
    cover?: File
    video?: File
    cover_rotate?: CoverRotateDegrees
  },
  options?: { removeVideo?: boolean },
): FormData {
  const fd = new FormData()
  fd.set('title', values.title.trim())
  fd.set('description', values.description.trim())
  fd.set('author_name', values.author_name.trim())
  fd.set('category_id', values.category_id)
  fd.set('difficulty', values.difficulty)
  fd.set('prep_minutes', String(values.prep_minutes))
  fd.set('cook_minutes', String(values.cook_minutes))
  fd.set('servings', String(values.servings))
  fd.set('website', values.website ?? '')
  fd.set(
    'ingredients',
    JSON.stringify(values.ingredients.map((i) => i.value.trim()).filter(Boolean)),
  )
  fd.set(
    'steps',
    JSON.stringify(values.steps.map((s) => s.value.trim()).filter(Boolean)),
  )
  const rotate = values.cover_rotate ?? 0
  fd.set('cover_rotate', String(rotate))
  if (values.cover instanceof File) {
    fd.set('cover', values.cover)
  }
  if (values.video instanceof File) {
    fd.set('video', values.video)
  } else if (options?.removeVideo) {
    fd.set('remove_video', '1')
  }
  return fd
}
