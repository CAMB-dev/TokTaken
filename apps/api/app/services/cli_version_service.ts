import {
  compareSemverVersions,
  extractClientVersionFromHeaders,
  normalizeClientVersion,
  type CliVersionInfoResponse,
} from '@toktaken/shared'
import cliConfig, { type CliVersionConfig } from '#config/cli'

export interface ResolveCliVersionInput {
  currentQuery?: string | null
  clientVersionHeader?: string | null
  userAgentHeader?: string | null
  now?: Date
}

export default class CliVersionService {
  constructor(private readonly config: CliVersionConfig = cliConfig) {}

  getVersionInfo(input: ResolveCliVersionInput = {}): CliVersionInfoResponse {
    const currentVersion =
      normalizeClientVersion(input.currentQuery) ??
      extractClientVersionFromHeaders(input.clientVersionHeader, input.userAgentHeader)

    const latestVersion = this.config.latestVersion
    const minSupportedVersion = this.config.minSupportedVersion

    const cmpLatest =
      currentVersion !== null ? compareSemverVersions(currentVersion, latestVersion) : null
    const updateAvailable = cmpLatest !== null && cmpLatest < 0

    const cmpMin =
      currentVersion !== null && minSupportedVersion !== null
        ? compareSemverVersions(currentVersion, minSupportedVersion)
        : null
    const updateRequired = cmpMin !== null && cmpMin < 0

    return {
      packageName: this.config.packageName,
      latestVersion,
      minSupportedVersion,
      upgradeCommand: this.config.upgradeCommand,
      releaseNotesUrl: this.config.releaseNotesUrl,
      message: this.config.message,
      currentVersion,
      updateAvailable,
      updateRequired,
      checkedAt: (input.now ?? new Date()).toISOString(),
    }
  }
}
