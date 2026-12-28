import { test } from '@japa/runner'
import {
  compareSemverVersions,
  extractClientVersionFromHeaders,
  normalizeClientVersion,
} from '@toktaken/shared'
import CliVersionService from '#services/cli_version_service'

test.group('CliVersionService & SemVer helpers', () => {
  test('compares semver versions including prereleases and rejects malformed inputs', ({
    assert,
  }) => {
    assert.equal(normalizeClientVersion('v0.2.0'), '0.2.0')
    assert.equal(normalizeClientVersion(' 0.2.1-beta.1 '), '0.2.1-beta.1')
    assert.isNull(normalizeClientVersion('not-a-version'))
    assert.isNull(normalizeClientVersion(''))

    assert.equal(compareSemverVersions('0.1.0', '0.2.0'), -1)
    assert.equal(compareSemverVersions('0.2.0-beta.1', '0.2.0'), -1)
    assert.equal(compareSemverVersions('0.2.0-alpha.1', '0.2.0-beta.1'), -1)
    assert.equal(compareSemverVersions('0.2.0', '0.2.0'), 0)
    assert.equal(compareSemverVersions('0.10.0', '0.2.0'), 1)
    assert.isNull(compareSemverVersions('invalid', '0.2.0'))
  })

  test('extracts client version preferring explicit header over User-Agent fallback', ({
    assert,
  }) => {
    assert.equal(
      extractClientVersionFromHeaders('0.3.0', 'toktaken-harness-reporter/0.1.0'),
      '0.3.0'
    )
    assert.equal(
      extractClientVersionFromHeaders(undefined, 'toktaken-harness-reporter/0.1.0'),
      '0.1.0'
    )
    assert.equal(extractClientVersionFromHeaders(null, 'toktaken-harness-relay/0.2.0'), '0.2.0')
    assert.equal(extractClientVersionFromHeaders(null, 'toktaken-cli/0.2.1-rc.1'), '0.2.1-rc.1')
    assert.isNull(extractClientVersionFromHeaders(null, 'Mozilla/5.0'))
  })

  test('computes updateAvailable and updateRequired against latest and minSupported versions', ({
    assert,
  }) => {
    const service = new CliVersionService({
      packageName: '@toktaken/harness-cli',
      latestVersion: '0.3.0',
      minSupportedVersion: '0.2.0',
      upgradeCommand: 'npm i -g @toktaken/harness-cli@latest',
      releaseNotesUrl: 'https://github.com/Hanmo123/TokTaken/releases',
      message: '请尽快更新至最新版本',
    })

    const now = new Date('2026-12-28T12:00:00.000Z')

    // Below minSupportedVersion -> both updateAvailable and updateRequired
    const veryOld = service.getVersionInfo({ currentQuery: '0.1.0', now })
    assert.equal(veryOld.currentVersion, '0.1.0')
    assert.equal(veryOld.latestVersion, '0.3.0')
    assert.equal(veryOld.minSupportedVersion, '0.2.0')
    assert.isTrue(veryOld.updateAvailable)
    assert.isTrue(veryOld.updateRequired)
    assert.equal(veryOld.message, '请尽快更新至最新版本')
    assert.equal(veryOld.checkedAt, '2026-12-28T12:00:00.000Z')

    // Supported but behind latest -> updateAvailable only
    const behindLatest = service.getVersionInfo({
      clientVersionHeader: '0.2.0',
      userAgentHeader: 'toktaken-harness-reporter/0.1.0',
      now,
    })
    assert.equal(behindLatest.currentVersion, '0.2.0')
    assert.isTrue(behindLatest.updateAvailable)
    assert.isFalse(behindLatest.updateRequired)

    // Up to date -> neither flag set
    const current = service.getVersionInfo({
      userAgentHeader: 'toktaken-harness-relay/0.3.0',
      now,
    })
    assert.equal(current.currentVersion, '0.3.0')
    assert.isFalse(current.updateAvailable)
    assert.isFalse(current.updateRequired)

    // Unprovided or invalid current version -> null currentVersion, flags false
    const unknown = service.getVersionInfo({ currentQuery: 'bad-ver', now })
    assert.isNull(unknown.currentVersion)
    assert.isFalse(unknown.updateAvailable)
    assert.isFalse(unknown.updateRequired)
  })
})
