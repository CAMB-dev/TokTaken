import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import PublicProfileService from '#services/public_profile_service'
import { publicProfileQueryValidator } from '#validators/public_profile'

@inject()
export default class PublicProfilesController {
  constructor(private readonly publicProfileService: PublicProfileService) {}

  async show({ params, request, serialize }: HttpContext) {
    const query = await publicProfileQueryValidator.validate(request.qs())
    const profile = await this.publicProfileService.getPublicProfile(
      String(params.slug ?? ''),
      query
    )
    return serialize(profile)
  }
}
