const KEY = 'tarifler.commentAuthorName'

export function getRememberedCommentAuthor(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function setRememberedCommentAuthor(name: string): void {
  try {
    localStorage.setItem(KEY, name)
  } catch {
    // ignore
  }
}

export function clearRememberedCommentAuthor(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
