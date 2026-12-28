import { spawn, type SpawnOptions } from 'node:child_process'

export type OpenBrowserFn = (url: string) => boolean | Promise<boolean>

interface SpawnedBrowserHandle {
  on(event: 'error', listener: () => void): unknown
  unref(): void
}

export type BrowserSpawnImpl = (
  command: string,
  args: readonly string[],
  options: SpawnOptions
) => SpawnedBrowserHandle

/**
 * Best-effort, fail-open browser launcher for device authorization URLs.
 * Never throws and never launches text-mode browsers on headless Linux/SSH hosts.
 */
export function tryOpenBrowser(
  url: string,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  spawnImpl: BrowserSpawnImpl = spawn
): boolean {
  if (!/^https?:\/\//i.test(url)) {
    return false
  }

  if (
    env.CI === 'true' ||
    env.CI === '1' ||
    env.TOKTAKEN_NO_BROWSER === '1' ||
    env.BROWSER === 'none' ||
    env.NODE_ENV === 'test'
  ) {
    return false
  }

  let command: string
  let args: string[]
  let spawnOptions: SpawnOptions = { detached: true, stdio: 'ignore' }

  if (platform === 'darwin') {
    command = 'open'
    args = [url]
  } else if (platform === 'win32') {
    command = 'cmd'
    args = ['/c', 'start', '', url]
    spawnOptions = { detached: true, stdio: 'ignore', windowsHide: true }
  } else if (platform === 'linux') {
    if (env.WSL_DISTRO_NAME || env.WSL_INTEROP) {
      command = 'cmd.exe'
      args = ['/c', 'start', '', url]
    } else if (env.DISPLAY || env.WAYLAND_DISPLAY) {
      command = 'xdg-open'
      args = [url]
    } else {
      return false
    }
  } else {
    return false
  }

  try {
    const child = spawnImpl(command, args, spawnOptions)
    child.on('error', () => {})
    child.unref()
    return true
  } catch {
    return false
  }
}
