import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { PublicProfileNotFoundException } from '#exceptions/public_profile_exception'
import PublicLeaderboardService from '#services/public_leaderboard_service'
import PublicProfileService from '#services/public_profile_service'
import {
  publicLeaderboardQueryValidator,
  publicProfileParamsValidator,
  publicProfileQueryValidator,
} from '#validators/public_profile'

@inject()
export default class PublicProfilesController {
  constructor(
    private readonly publicProfileService: PublicProfileService,
    private readonly publicLeaderboardService: PublicLeaderboardService
  ) {}

  async show({ params, request, serialize }: HttpContext) {
    const rawSlug = String(params.slug ?? '')
    const [slugError, routeParams] = await publicProfileParamsValidator.tryValidate({
      slug: rawSlug,
    })
    if (slugError) {
      throw new PublicProfileNotFoundException(rawSlug)
    }

    const query = await publicProfileQueryValidator.validate(request.qs())
    const profile = await this.publicProfileService.getPublicProfile(routeParams.slug, query)
    return serialize(profile)
  }

  async leaderboard({ request, serialize }: HttpContext) {
    const query = await publicLeaderboardQueryValidator.validate(request.qs())
    const board = await this.publicLeaderboardService.getLeaderboard(query)
    return serialize(board)
  }
}
