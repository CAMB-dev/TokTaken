import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import HealthService from '#services/health_service'

@inject()
export default class HealthController {
  constructor(private readonly healthService: HealthService) {}

  async show({ response, serialize }: HttpContext) {
    const status = await this.healthService.check()
    const httpStatus = status.status === 'ok' ? 200 : 503
    return response.status(httpStatus).send(serialize(status))
  }
}
