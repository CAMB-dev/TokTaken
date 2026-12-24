import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import TelemetryAnalyticsService from '#services/telemetry_analytics_service'
import { personalAnalyticsQueryValidator } from '#validators/analytics'

@inject()
export default class TelemetryAnalyticsController {
  constructor(private readonly telemetryAnalyticsService: TelemetryAnalyticsService) {}

  async personal({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const query = await request.validateUsing(personalAnalyticsQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getPersonalDashboard(user.id, query)
    return serialize(result)
  }
}
