/** Copy text to the clipboard; falls back to a prompt the user can copy from. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    window.prompt('Copy this message:', text)
    return false
  }
}

/** Open the device share sheet (phones, some desktops). Returns false if unavailable/cancelled. */
export async function shareText(text: string): Promise<boolean> {
  if (typeof navigator.share !== 'function') return false
  try {
    await navigator.share({ text })
    return true
  } catch {
    return false
  }
}

export const canShare = (): boolean => typeof navigator.share === 'function'
