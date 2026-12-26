import os from 'node:os'
import path from 'node:path'
import type { ReporterPaths } from './types.js'

export interface PathOptions {
  homeDir?: string
  env?: NodeJS.ProcessEnv
}

/**
 * Resolves XDG-compliant local configuration and state directories for TokTaken reporter.
 */
export function resolveReporterPaths(options: PathOptions = {}): ReporterPaths {
  const env = options.env ?? process.env
  const homeDir = options.homeDir ?? os.homedir()

  const configRoot = env.TOKTAKEN_CONFIG_DIR?.trim()
    ? path.resolve(env.TOKTAKEN_CONFIG_DIR.trim())
    : path.join(env.XDG_CONFIG_HOME?.trim() || path.join(homeDir, '.config'), 'toktaken')

  const stateRoot = env.TOKTAKEN_STATE_DIR?.trim()
    ? path.resolve(env.TOKTAKEN_STATE_DIR.trim())
    : path.join(
        env.XDG_STATE_HOME?.trim() || path.join(homeDir, '.local', 'state'),
        'toktaken'
      )

  return {
    configDir: configRoot,
    configFile: path.join(configRoot, 'config.json'),
    stateDir: stateRoot,
    spoolDir: path.join(stateRoot, 'spool'),
    deadLetterDir: path.join(stateRoot, 'dead-letter'),
    cursorDir: path.join(stateRoot, 'cursors'),
    logDir: path.join(stateRoot, 'logs'),
    logFile: path.join(stateRoot, 'logs', 'reporter.log'),
  }
}
