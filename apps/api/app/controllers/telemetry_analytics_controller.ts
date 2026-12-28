import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import OrganizationLeaderboardService from '#services/organization_leaderboard_service'
import OrganizationTrendsService from '#services/organization_trends_service'
import TelemetryAnalyticsService from '#services/telemetry_analytics_service'
import {
  organizationAnalyticsQueryValidator,
  organizationLeaderboardQueryValidator,
  overviewQueryValidator,
  overviewTrendQueryValidator,
  personalAnalyticsQueryValidator,
  personalModelsToolsQueryValidator,
} from '#validators/analytics'
import { organizationIdParamValidator } from '#validators/organization'

@inject()
export default class TelemetryAnalyticsController {
  constructor(
    private readonly telemetryAnalyticsService: TelemetryAnalyticsService,
    private readonly organizationLeaderboardService: OrganizationLeaderboardService,
    private readonly organizationTrendsService: OrganizationTrendsService
  ) {}

  async personalOverview({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const query = await request.validateUsing(overviewQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getPersonalOverview(user.id, query)
    return serialize(result)
  }

  async organizationOverview({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const query = await request.validateUsing(overviewQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getOrganizationOverview(user.id, id, query)
    return serialize(result)
  }

  async personalRealtime({ auth, serialize }: HttpContext) {
    const user = auth.getUserOrFail()

    const result = await this.telemetryAnalyticsService.getPersonalRealtime(user.id)
    return serialize(result)
  }

  async organizationRealtime({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })

    const result = await this.telemetryAnalyticsService.getOrganizationRealtime(user.id, id)
    return serialize(result)
  }

  async personalTrend({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const query = await request.validateUsing(overviewTrendQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getPersonalTrend(user.id, query)
    return serialize(result)
  }

  async organizationTrend({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const query = await request.validateUsing(overviewTrendQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getOrganizationTrend(user.id, id, query)
    return serialize(result)
  }

  async personalRankings({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const query = await request.validateUsing(overviewTrendQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getPersonalRankings(user.id, query)
    return serialize(result)
  }

  async organizationRankings({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const query = await request.validateUsing(overviewTrendQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getOrganizationRankings(user.id, id, query)
    return serialize(result)
  }

  async organizationLeaderboard({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const query = await request.validateUsing(organizationLeaderboardQueryValidator, {
      data: request.qs(),
    })

    const result = await this.organizationLeaderboardService.getLeaderboard(user.id, id, query)
    return serialize(result)
  }

  async organizationTrends({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const query = await request.validateUsing(overviewQueryValidator, {
      data: request.qs(),
    })

    const result = await this.organizationTrendsService.getOrganizationTrends(user.id, id, query)
    return serialize(result)
  }

  async personalHeatmap({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const query = await request.validateUsing(overviewQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getPersonalHeatmap(user.id, query)
    return serialize(result)
  }

  async organizationHeatmap({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const query = await request.validateUsing(overviewQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getOrganizationHeatmap(user.id, id, query)
    return serialize(result)
  }

  async personalModelsTools({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const query = await request.validateUsing(personalModelsToolsQueryValidator, {
      data: request.qs(),
    })

    const result = await this.telemetryAnalyticsService.getPersonalModelsTools(user.id, query)
    return serialize(result)
  }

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
