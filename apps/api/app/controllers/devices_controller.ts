import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import DeviceService from '#services/device_service'
import {
  createDeviceValidator,
  deviceIdParamValidator,
  listDevicesQueryValidator,
  updateDeviceValidator,
} from '#validators/device'

@inject()
export default class DevicesController {
  constructor(private readonly deviceService: DeviceService) {}

  async index({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const query = await request.validateUsing(listDevicesQueryValidator, {
      data: request.qs(),
    })

    const result = await this.deviceService.listDevices(user.id, query)
    return serialize(result)
  }

  async store({ auth, request, response, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(createDeviceValidator)

    const result = await this.deviceService.createDevice(user.id, payload)
    return response.status(201).send(serialize(result))
  }

  async show({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(deviceIdParamValidator, {
      data: { id: params.id },
    })

    const device = await this.deviceService.getDevice(user.id, id)
    return serialize(device)
  }

  async update({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(deviceIdParamValidator, {
      data: { id: params.id },
    })
    const payload = await request.validateUsing(updateDeviceValidator)

    const device = await this.deviceService.updateDevice(user.id, id, payload)
    return serialize(device)
  }

  async rotateKey({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(deviceIdParamValidator, {
      data: { id: params.id },
    })

    const result = await this.deviceService.rotateDeviceKey(user.id, id)
    return serialize(result)
  }

  async revoke({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(deviceIdParamValidator, {
      data: { id: params.id },
    })

    const device = await this.deviceService.revokeDevice(user.id, id)
    return serialize(device)
  }

  async destroy({ auth, params, request, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(deviceIdParamValidator, {
      data: { id: params.id },
    })

    await this.deviceService.deleteDevice(user.id, id)
    return response.noContent()
  }
}
