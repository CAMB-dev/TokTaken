export function useSecurityDialog() {
  const isOpen = useState<boolean>('toktaken-security-dialog-open', () => false)

  function openSecurityDialog() {
    isOpen.value = true
  }

  function closeSecurityDialog() {
    isOpen.value = false
  }

  return {
    isOpen,
    openSecurityDialog,
    closeSecurityDialog,
  }
}
