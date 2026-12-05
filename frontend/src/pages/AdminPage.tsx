import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { useId, useState, type FormEvent } from 'react'
import { BackButton } from '@/components/BackButton'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import { Donut } from '@/components/icons/FoodIcons'
import {
  deleteAdminComment,
  deleteAdminRecipe,
  getAdminReports,
  hideAdminComment,
  hideAdminRecipe,
  unhideAdminComment,
  unhideAdminRecipe,
  verifyAdminToken,
  type AdminReportItem,
  type AdminReportsFilter,
} from '@/lib/admin'
import {
  clearAdminToken,
  getAdminToken,
  setAdminToken,
} from '@/lib/adminTokenStorage'
import { ApiRequestError } from '@/lib/api'
import { formatRelativeTr } from '@/lib/format'
import { formatReportReason } from '@/lib/reports'

export function AdminPage() {
  const [tokenInput, setTokenInput] = useState('')
  const [authed, setAuthed] = useState(() => Boolean(getAdminToken()))
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loggingIn, setLoggingIn] = useState(false)
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState<AdminReportsFilter>('all')
  const [actionError, setActionError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminReportItem | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [commentDeleteId, setCommentDeleteId] = useState<number | null>(null)

  const tokenFieldId = useId()
  const queryClient = useQueryClient()

  const reportsQuery = useQuery({
    queryKey: ['admin-reports', page, filter],
    queryFn: () => getAdminReports(page, filter),
    enabled: authed,
    retry: false,
  })

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setLoginError(null)
    setLoggingIn(true)
    const token = tokenInput.trim()
    setAdminToken(token)
    try {
      await verifyAdminToken()
      setAuthed(true)
      setTokenInput('')
      setPage(1)
    } catch (err) {
      clearAdminToken()
      setAuthed(false)
      if (err instanceof ApiRequestError && err.status === 429) {
        setLoginError(err.message)
      } else {
        setLoginError('Kod hatalı veya yetkisiz.')
      }
    } finally {
      setLoggingIn(false)
    }
  }

  function handleLogout() {
    clearAdminToken()
    setAuthed(false)
    setPage(1)
    setActionError(null)
    queryClient.removeQueries({ queryKey: ['admin-reports'] })
  }

  const actionMutation = useMutation({
    mutationFn: async (fn: () => Promise<void>) => {
      await fn()
    },
    onSuccess: async () => {
      setActionError(null)
      await queryClient.invalidateQueries({ queryKey: ['admin-reports'] })
    },
    onError: (err: unknown) => {
      if (err instanceof ApiRequestError) {
        if (err.status === 403) {
          handleLogout()
          setLoginError('Oturum geçersiz. Tekrar giriş yap.')
          return
        }
        setActionError(err.message)
        return
      }
      setActionError('İşlem başarısız.')
    },
  })

  if (!authed) {
    return (
      <div className="min-h-svh bg-cream px-4 py-10">
        <Helmet>
          <title>Admin | Tarifler</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="mx-auto mb-4 w-full max-w-[420px]">
          <BackButton fallback="/" />
        </div>
        <div className="mx-auto w-full max-w-[420px] rounded-[28px] bg-paper p-6 shadow-candy">
          <div className="flex items-center gap-3">
            <Donut size={40} />
            <h1 className="font-display text-2xl font-semibold text-ink">Admin</h1>
          </div>
          <p className="mt-2 text-sm text-ink-muted">
            Yönetim için admin kodunu gir. Bu sayfa herkese açık listelenmez.
          </p>
          <form className="mt-5 space-y-3" onSubmit={(e) => void handleLogin(e)}>
            <label htmlFor={tokenFieldId} className="block text-[15px] font-extrabold text-ink">
              Admin kodu
            </label>
            <input
              id={tokenFieldId}
              type="password"
              autoComplete="current-password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              disabled={loggingIn}
              className="w-full rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-tomato"
            />
            {loginError ? (
              <p className="text-sm font-bold text-berry" role="alert">
                {loginError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={loggingIn || tokenInput.trim() === ''}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tomato px-5 py-2 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark disabled:opacity-60"
            >
              {loggingIn ? 'Kontrol ediliyor…' : 'Giriş'}
            </button>
          </form>
          <p className="mt-4 text-center text-sm">
            <Link to="/" className="font-extrabold text-tomato underline-offset-2 hover:underline">
              Ana sayfaya dön
            </Link>
          </p>
        </div>
      </div>
    )
  }

  const items = reportsQuery.data?.items ?? []
  const totalPages = reportsQuery.data?.totalPages ?? 0

  return (
    <div className="min-h-svh bg-cream px-4 py-8 sm:px-8">
      <Helmet>
        <title>Admin raporlar | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <BackButton fallback="/" />
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
              Raporlar
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              {reportsQuery.data
                ? `Açık rapor: ${reportsQuery.data.openCount} · Bu listede: ${reportsQuery.data.total}`
                : 'Yükleniyor…'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 py-2 text-sm font-extrabold text-ink hover:bg-paper"
            >
              Siteye dön
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-11 items-center rounded-full bg-berry px-4 py-2 text-sm font-extrabold text-paper"
            >
              Çıkış
            </button>
          </div>
        </header>

        {actionError ? (
          <p className="rounded-2xl bg-berry/10 px-4 py-3 text-sm font-bold text-berry" role="alert">
            {actionError}
          </p>
        ) : null}

        <div
          role="tablist"
          aria-label="Rapor filtresi"
          className="flex flex-wrap gap-2"
        >
          {(
            [
              ['all', 'Tümü'],
              ['open', 'Açık'],
              ['auto_hidden', 'Otomatik gizlenenler'],
            ] as const
          ).map(([value, label]) => {
            const selected = filter === value
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setFilter(value)
                  setPage(1)
                }}
                className={[
                  'inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-extrabold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
                  selected
                    ? 'bg-butter text-ink shadow-[inset_0_0_0_3px_#4A2A2F]'
                    : 'border border-line bg-paper text-ink hover:bg-cream',
                ].join(' ')}
              >
                {label}
              </button>
            )
          })}
        </div>

        {reportsQuery.isLoading ? (
          <div className="space-y-3" aria-busy aria-label="Raporlar yükleniyor">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-[28px] bg-paper shadow-candy" />
            ))}
          </div>
        ) : null}

        {reportsQuery.isError ? (
          <div className="rounded-[28px] bg-paper p-6 shadow-candy" role="alert">
            <p className="text-ink">Raporlar yüklenemedi.</p>
            <button
              type="button"
              onClick={() => void reportsQuery.refetch()}
              className="mt-3 inline-flex min-h-11 rounded-full bg-tomato px-4 py-2 text-sm font-extrabold text-paper"
            >
              Tekrar dene
            </button>
          </div>
        ) : null}

        {reportsQuery.isSuccess && items.length === 0 ? (
          <div className="rounded-[28px] bg-paper p-8 text-center shadow-candy">
            <p className="font-display text-xl text-ink">Bekleyen rapor yok</p>
          </div>
        ) : null}

        {items.length > 0 ? (
          <ul className="space-y-4">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-[28px] bg-paper p-5 shadow-candy"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">
                      {item.targetType === 'recipe' ? 'Tarif' : 'Yorum'}
                      {item.isHidden ? ' · gizli' : ''}
                      {item.reportCount != null
                        ? ` · ${item.reportCount} rapor`
                        : ''}
                    </p>
                    <p className="mt-1 font-display text-xl font-semibold text-ink">
                      {item.targetSummary || `#${item.targetId}`}
                    </p>
                    {item.reason || item.reasonNote ? (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-muted">
                        Sebep:{' '}
                        {formatReportReason(item.reason, item.reasonNote)}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-ink-muted">
                      {formatRelativeTr(item.createdAt)}
                    </p>
                  </div>
                  {item.targetSlug ? (
                    <Link
                      to={`/tarif/${item.targetSlug}`}
                      className="text-sm font-extrabold text-tomato underline-offset-2 hover:underline"
                    >
                      Tarife git
                    </Link>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {item.targetType === 'recipe' ? (
                    <>
                      {!item.isHidden ? (
                        <ActionChip
                          label="Gizle"
                          disabled={actionMutation.isPending}
                          onClick={() =>
                            actionMutation.mutate(() =>
                              hideAdminRecipe(item.targetId),
                            )
                          }
                        />
                      ) : (
                        <ActionChip
                          label="Göster"
                          disabled={actionMutation.isPending}
                          onClick={() =>
                            actionMutation.mutate(() =>
                              unhideAdminRecipe(item.targetId),
                            )
                          }
                        />
                      )}
                      <ActionChip
                        label="Sil"
                        danger
                        disabled={actionMutation.isPending}
                        onClick={() => {
                          setDeleteConfirm('')
                          setDeleteTarget(item)
                        }}
                      />
                    </>
                  ) : (
                    <>
                      {!item.isHidden ? (
                        <ActionChip
                          label="Gizle"
                          disabled={actionMutation.isPending}
                          onClick={() =>
                            actionMutation.mutate(() =>
                              hideAdminComment(item.targetId),
                            )
                          }
                        />
                      ) : (
                        <ActionChip
                          label="Geri aç"
                          disabled={actionMutation.isPending}
                          onClick={() =>
                            actionMutation.mutate(() =>
                              unhideAdminComment(item.targetId),
                            )
                          }
                        />
                      )}
                      <ActionChip
                        label="Sil"
                        danger
                        disabled={actionMutation.isPending}
                        onClick={() => setCommentDeleteId(item.targetId)}
                      />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-paper px-3 text-sm font-extrabold disabled:opacity-40"
            >
              Önceki
            </button>
            <span className="text-sm font-extrabold text-ink">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-paper px-3 text-sm font-extrabold disabled:opacity-40"
            >
              Sonraki
            </button>
          </div>
        ) : null}
      </div>

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title="Tarifi kalıcı sil"
        recipeTitle={deleteTarget?.targetSummary ?? ''}
        confirmValue={deleteConfirm}
        onConfirmValueChange={setDeleteConfirm}
        confirming={actionMutation.isPending}
        error={actionError}
        onClose={() => {
          if (!actionMutation.isPending) {
            setDeleteTarget(null)
            setDeleteConfirm('')
          }
        }}
        onConfirm={() => {
          if (!deleteTarget) return
          actionMutation.mutate(
            () => deleteAdminRecipe(deleteTarget.targetId),
            {
              onSuccess: () => {
                setDeleteTarget(null)
                setDeleteConfirm('')
              },
            },
          )
        }}
      />

      {commentDeleteId !== null ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !actionMutation.isPending) {
              setCommentDeleteId(null)
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="comment-delete-title"
            className="w-full max-w-md rounded-[28px] border-2 border-berry bg-paper p-5 shadow-candy"
          >
            <h2
              id="comment-delete-title"
              className="font-display text-xl font-semibold text-berry"
            >
              Yorumu sil
            </h2>
            <p className="mt-2 text-sm text-ink">
              Bu yorum ve varsa yanıtları kalıcı olarak silinecek.
            </p>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => setCommentDeleteId(null)}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-5 py-2 text-sm font-extrabold"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => {
                  const id = commentDeleteId
                  actionMutation.mutate(() => deleteAdminComment(id), {
                    onSuccess: () => setCommentDeleteId(null),
                  })
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-berry px-5 py-2 text-sm font-extrabold text-paper"
              >
                {actionMutation.isPending ? 'Siliniyor…' : 'Kalıcı olarak sil'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ActionChip({
  label,
  onClick,
  disabled,
  danger = false,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={[
        'inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-extrabold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 disabled:opacity-50',
        danger
          ? 'bg-berry text-paper focus-visible:outline-berry'
          : 'border border-line bg-cream text-ink focus-visible:outline-tomato',
      ].join(' ')}
    >
      {label}
    </button>
  )
}
