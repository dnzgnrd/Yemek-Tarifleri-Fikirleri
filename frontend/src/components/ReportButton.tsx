import { Flag } from 'lucide-react'
import { useState } from 'react'
import { ReportModal } from '@/components/ReportModal'
import type { ReportTargetType } from '@/lib/reports'

interface ReportButtonProps {
  targetType: ReportTargetType
  targetId: number
  label?: string
  className?: string
}

export function ReportButton({
  targetType,
  targetId,
  label = 'Rapor et',
  className = '',
}: ReportButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={[
          'inline-flex min-h-11 items-center gap-1 text-sm font-extrabold text-ink-muted hover:text-berry focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
          className,
        ].join(' ')}
      >
        <Flag className="size-3.5" aria-hidden />
        {label}
      </button>
      <ReportModal
        open={open}
        targetType={targetType}
        targetId={targetId}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
