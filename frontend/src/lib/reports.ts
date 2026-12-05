import { apiPostJson } from '@/lib/api'

export type ReportTargetType = 'recipe' | 'comment'

export const REPORT_REASON_OPTIONS = [
  { code: 'spam', label: 'Spam' },
  { code: 'uygunsuz', label: 'Uygunsuz' },
  { code: 'telif', label: 'Telif' },
  { code: 'yanlis_bilgi', label: 'Yanlış bilgi' },
  { code: 'diger', label: 'Diğer' },
] as const

export type ReportReasonCode = (typeof REPORT_REASON_OPTIONS)[number]['code']

export interface CreateReportInput {
  target_type: ReportTargetType
  target_id: number
  reason?: ReportReasonCode
  note?: string
  website?: string
}

interface CreateReportEnvelope {
  data: { ok: true; already_reported?: true } | null
  error: string | Record<string, string> | null
}

export function createReport(input: CreateReportInput): Promise<void> {
  return apiPostJson<CreateReportEnvelope>('/api/reports', {
    target_type: input.target_type,
    target_id: input.target_id,
    reason: input.reason ?? '',
    note: input.note ?? '',
    website: input.website ?? '',
  }).then((payload) => {
    if (!payload?.data?.ok) {
      throw new Error('Rapor gönderilemedi.')
    }
  })
}

export function formatReportReason(
  reason: string | null,
  note: string | null | undefined,
): string {
  if (!reason && !note) return ''
  const opt = REPORT_REASON_OPTIONS.find((o) => o.code === reason)
  const label = opt ? opt.label : (reason ?? '')
  if (note && note.trim() !== '') {
    return label ? `${label} — ${note}` : note
  }
  return label
}
