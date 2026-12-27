export function usePublicProfileDialog() {
  const isOpen = useState<boolean>('toktaken-public-profile-dialog-open', () => false)

  function openPublicProfileDialog() {
    isOpen.value = true
  }

  function closePublicProfileDialog() {
    isOpen.value = false
  }

  return {
    isOpen,
    openPublicProfileDialog,
    closePublicProfileDialog,
  }
}
