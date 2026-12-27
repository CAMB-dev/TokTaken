export type SettingsTabId = 'public-profile' | 'security'

export function useSettingsDialog() {
  const isOpen = useState<boolean>('toktaken-settings-dialog-open', () => false)
  const activeTab = useState<SettingsTabId>('toktaken-settings-dialog-tab', () => 'public-profile')

  function openSettingsDialog(tab: SettingsTabId = 'public-profile') {
    activeTab.value = tab
    isOpen.value = true
  }

  function closeSettingsDialog() {
    isOpen.value = false
  }

  return {
    isOpen,
    activeTab,
    openSettingsDialog,
    closeSettingsDialog,
  }
}
