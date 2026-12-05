import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Cookie } from '@/components/icons/FoodIcons'
import { ApiRequestError } from '@/lib/api'
import { useMyRating, useRateRecipe } from '@/hooks/useRecipeEngagement'

interface RatingInputProps {
  slug: string
}

export function RatingInput({ slug }: RatingInputProps) {
  const groupId = useId()
  const myRating = useMyRating(slug)
  const rateMutation = useRateRecipe(slug)

  const [hover, setHover] = useState<number | null>(null)
  const [selected, setSelected] = useState<number>(0)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (myRating.data?.yourScore) {
      setSelected(myRating.data.yourScore)
    }
  }, [myRating.data?.yourScore])

  const display = hover ?? selected
  const busy = rateMutation.isPending || myRating.isLoading

  async function submit(score: number) {
    setError(null)
    const hadScore = (myRating.data?.yourScore ?? 0) > 0
    try {
      await rateMutation.mutateAsync(score)
      setSelected(score)
      setFeedback(hadScore ? 'Puanını güncelledin' : 'Puanın kaydedildi')
      window.setTimeout(() => setFeedback(null), 2500)
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 429) {
        setError('Çok hızlı puan veriyorsun, biraz bekle')
      } else if (err instanceof ApiRequestError) {
        setError(err.message)
      } else {
        setError('Puan gönderilemedi')
      }
    }
  }

  function onKeyDown(event: KeyboardEvent, score: number) {
    if (busy) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = Math.min(5, score + 1)
      setSelected(next)
      void submit(next)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      const next = Math.max(1, score - 1)
      setSelected(next)
      void submit(next)
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      void submit(score)
    }
  }

  return (
    <section
      id="rating-section"
      className="space-y-3 rounded-[28px] bg-paper p-6 shadow-candy"
    >
      <h2 className="font-display text-[26px] font-semibold text-ink">Puan ver</h2>

      {myRating.isLoading ? (
        <div className="h-8 w-40 animate-pulse rounded-full bg-line" aria-busy />
      ) : (
        <>
          <div
            role="radiogroup"
            aria-label="Tarife puan ver"
            className="flex flex-wrap items-center gap-1"
            onMouseLeave={() => setHover(null)}
          >
            {[1, 2, 3, 4, 5].map((score) => {
              const filled = display >= score
              return (
                <button
                  key={score}
                  type="button"
                  role="radio"
                  aria-checked={selected === score}
                  aria-label={`5 üzerinden ${score} puan ver`}
                  disabled={busy}
                  id={`${groupId}-${score}`}
                  data-rating-cookie={score === 1 ? 'first' : undefined}
                  className="rounded-full p-1.5 text-ink transition focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-50"
                  onMouseEnter={() => setHover(score)}
                  onFocus={() => setHover(score)}
                  onBlur={() => setHover(null)}
                  onClick={() => void submit(score)}
                  onKeyDown={(e) => onKeyDown(e, score)}
                >
                  <Cookie size={36} filled={filled} className="size-9" />
                </button>
              )
            })}
          </div>

          {selected > 0 ? (
            <p className="text-sm text-ink-muted">Puanın: {selected}</p>
          ) : (
            <p className="text-sm text-ink-muted">Çerezlere tıklayarak puanla</p>
          )}
        </>
      )}

      {feedback ? (
        <p className="text-sm font-extrabold text-olive" role="status">
          {feedback}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-berry" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
