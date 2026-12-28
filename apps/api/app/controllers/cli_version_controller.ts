import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { TOKTAKEN_CLIENT_VERSION_HEADER } from '@toktaken/shared'
import CliVersionService from '#services/cli_version_service'
import { cliVersionQueryValidator } from '#validators/cli_version'

@inject()
export default class CliVersionController {
  constructor(private readonly cliVersionService: CliVersionService) {}

  async show({ request, serialize }: HttpContext) {
    const query = await cliVersionQueryValidator.validate(request.qs())

    const info = this.cliVersionService.getVersionInfo({
      currentQuery: query.current ?? null,
      clientVersionHeader: request.header(TOKTAKEN_CLIENT_VERSION_HEADER),
      userAgentHeader: request.header('user-agent'),
    })

    return serialize(info)
  }
}
