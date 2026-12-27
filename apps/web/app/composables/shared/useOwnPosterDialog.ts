import type { PublicProfileRange } from '@toktaken/shared'

export function useOwnPosterDialog() {
  const isOpen = useState<boolean>('toktaken-own-poster-dialog-open', () => false)
  const range = useState<PublicProfileRange>('toktaken-own-poster-dialog-range', () => 'last_30d')

  function openOwnPosterDialog(initialRange?: PublicProfileRange) {
    if (initialRange) {
      range.value = initialRange
    }
    isOpen.value = true
  }

  function closeOwnPosterDialog() {
    isOpen.value = false
  }

  return {
    isOpen,
    range,
    openOwnPosterDialog,
    closeOwnPosterDialog,
  }
}
