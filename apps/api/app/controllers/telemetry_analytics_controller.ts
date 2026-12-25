import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import TelemetryAnalyticsService from '#services/telemetry_analytics_service'
import {
  organizationAnalyticsQueryValidator,
  personalAnalyticsQueryValidator,
} from '#validators/analytics'
import { organizationIdParamValidator } from '#validators/organization'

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

  async organization({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const query = await request.validateUsing(organizationAnalyticsQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getOrganizationDashboard(user.id, id, query)
    return serialize(result)
  }
}
