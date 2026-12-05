import { useState } from 'react'
import { CommentForm } from '@/components/CommentForm'
import { ReportButton } from '@/components/ReportButton'
import { avatarColorClass, avatarInitial } from '@/lib/avatarColor'
import { formatRelativeTr } from '@/lib/format'
import { useComments } from '@/hooks/useRecipeEngagement'
import type { Comment } from '@/types'

interface CommentListProps {
  slug: string
  commentCount?: number
  onCommentCreated?: () => void
}

export function CommentList({
  slug,
  commentCount,
  onCommentCreated,
}: CommentListProps) {
  const commentsQuery = useComments(slug)
  const [replyTo, setReplyTo] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const pages = commentsQuery.data?.pages ?? []
  const items = pages.flatMap((p) => p.items)
  const totalFromPages = pages[0]?.total
  const headingCount = commentCount ?? totalFromPages ?? items.length

  function handleCreated() {
    setReplyTo(null)
    setToast('Yorumun eklendi')
    onCommentCreated?.()
    window.setTimeout(() => setToast(null), 2500)
  }

  return (
    <section className="space-y-6 rounded-[28px] bg-paper p-6 shadow-candy">
      <h2 className="font-display text-[26px] font-semibold text-ink">
        Yorumlar ({headingCount})
      </h2>

      <CommentForm slug={slug} onSuccess={handleCreated} layout="row" />

      {commentsQuery.isLoading ? (
        <div className="space-y-4" aria-busy aria-label="Yorumlar yükleniyor">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="animate-pulse space-y-2 rounded-2xl bg-cream p-4">
              <div className="flex gap-3">
                <div className="size-11 rounded-full bg-line" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded-full bg-line" />
                  <div className="h-3 w-full rounded-full bg-line" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {commentsQuery.isError ? (
        <div className="rounded-2xl border border-berry/30 bg-berry/5 p-4" role="alert">
          <p className="text-sm text-ink">Yorumlar yüklenemedi.</p>
          <button
            type="button"
            onClick={() => void commentsQuery.refetch()}
            className="mt-2 rounded-full bg-tomato px-4 py-2 text-sm font-extrabold text-paper hover:bg-tomato-dark"
          >
            Tekrar dene
          </button>
        </div>
      ) : null}

      {commentsQuery.isSuccess && items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center">
          <p className="font-display text-lg text-ink">İlk yorumu sen yaz</p>
          <p className="mt-1 text-sm text-ink-muted">
            Bu tarif hakkında fikrini paylaş — mutfak sohbeti burada başlar.
          </p>
        </div>
      ) : null}

      {items.length > 0 ? (
        <ul className="space-y-5">
          {items.map((comment) => (
            <li key={comment.id}>
              <CommentItem
                comment={comment}
                slug={slug}
                replyOpen={replyTo === comment.id}
                onReply={() => setReplyTo(comment.id)}
                onCancelReply={() => setReplyTo(null)}
                onReplySuccess={handleCreated}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {commentsQuery.hasNextPage ? (
        <button
          type="button"
          disabled={commentsQuery.isFetchingNextPage}
          onClick={() => void commentsQuery.fetchNextPage()}
          className="inline-flex min-h-11 rounded-full border border-line px-5 py-2 text-sm font-extrabold text-ink hover:bg-cream disabled:opacity-60"
        >
          {commentsQuery.isFetchingNextPage ? 'Yükleniyor…' : 'Daha fazla yükle'}
        </button>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-paper"
        >
          {toast}
        </div>
      ) : null}
    </section>
  )
}

function CommentItem({
  comment,
  slug,
  replyOpen,
  onReply,
  onCancelReply,
  onReplySuccess,
}: {
  comment: Comment
  slug: string
  replyOpen: boolean
  onReply: () => void
  onCancelReply: () => void
  onReplySuccess: () => void
}) {
  return (
    <article className="rounded-2xl bg-cream/60 p-4">
      <CommentBody comment={comment} />
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onReply}
          className="text-sm font-extrabold text-tomato hover:text-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          Yanıtla
        </button>
        <ReportButton targetType="comment" targetId={comment.id} />
      </div>

      {replyOpen ? (
        <div className="mt-4 border-t border-line pt-4">
          <CommentForm
            slug={slug}
            parentId={comment.id}
            submitLabel="Yanıtı gönder"
            onCancel={onCancelReply}
            onSuccess={onReplySuccess}
          />
        </div>
      ) : null}

      {comment.replies && comment.replies.length > 0 ? (
        <ul className="mt-4 space-y-3 border-l-2 border-line pl-4 sm:pl-6">
          {comment.replies.map((reply) => (
            <li key={reply.id}>
              <CommentBody comment={reply} />
              <ReportButton
                targetType="comment"
                targetId={reply.id}
                className="mt-2"
              />
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  )
}

function CommentBody({ comment }: { comment: Comment }) {
  return (
    <div className="flex gap-3">
      <div
        className={`flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-ink ${avatarColorClass(comment.authorName)}`}
        aria-hidden
      >
        {avatarInitial(comment.authorName)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="font-extrabold text-ink">{comment.authorName}</p>
          <time className="text-xs text-ink-muted" dateTime={comment.createdAt}>
            {formatRelativeTr(comment.createdAt)}
          </time>
        </div>
        <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink">
          {comment.body}
        </p>
      </div>
    </div>
  )
}
