import { z } from 'zod'

export const commentFormSchema = z.object({
  author_name: z
    .string()
    .trim()
    .min(2, 'Yazar adı 2-40 karakter olmalı.')
    .max(40, 'Yazar adı 2-40 karakter olmalı.'),
  body: z
    .string()
    .trim()
    .min(2, 'Yorum 2-1000 karakter olmalı.')
    .max(1000, 'Yorum 2-1000 karakter olmalı.'),
  website: z.string().optional().default(''),
})

export type CommentFormValues = z.output<typeof commentFormSchema>
export type CommentFormInput = z.input<typeof commentFormSchema>
