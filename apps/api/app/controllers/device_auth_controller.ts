import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import DeviceAuthSessionService from '#services/device_auth_session_service'
import {
  approveDeviceAuthSessionValidator,
  createDeviceAuthSessionValidator,
  deviceAuthTokenParamValidator,
  exchangeDeviceAuthCodeValidator,
  pollDeviceAuthSessionValidator,
} from '#validators/device_auth'

@inject()
export default class DeviceAuthController {
  constructor(private readonly deviceAuthSessionService: DeviceAuthSessionService) {}

  async store({ request, response, serialize }: HttpContext) {
    const payload = await request.validateUsing(createDeviceAuthSessionValidator)
    const result = await this.deviceAuthSessionService.createSession(payload)
    response.status(201)
    return serialize(result)
  }

  async show({ params, request, serialize }: HttpContext) {
    const { token } = await request.validateUsing(deviceAuthTokenParamValidator, {
      data: { token: params.token },
    })

    const result = await this.deviceAuthSessionService.previewSession(token)
    return serialize(result)
  }

  async approve({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { token } = await request.validateUsing(deviceAuthTokenParamValidator, {
      data: { token: params.token },
    })
    const payload = await request.validateUsing(approveDeviceAuthSessionValidator)

    const result = await this.deviceAuthSessionService.approveSession(user.id, token, payload)
    return serialize(result)
  }

  async deny({ auth, params, request, serialize }: HttpContext) {
    auth.getUserOrFail()
    const { token } = await request.validateUsing(deviceAuthTokenParamValidator, {
      data: { token: params.token },
    })

    const result = await this.deviceAuthSessionService.denySession(token)
    return serialize(result)
  }

  async poll({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(pollDeviceAuthSessionValidator)
    const result = await this.deviceAuthSessionService.pollSession(payload)
    return serialize(result)
  }

  async exchange({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(exchangeDeviceAuthCodeValidator)
    const result = await this.deviceAuthSessionService.exchangeCode(payload)
    return serialize(result)
  }
}
