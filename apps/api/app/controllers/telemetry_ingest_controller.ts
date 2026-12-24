import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { InvalidDeviceKeyException } from '#exceptions/device_exception'
import TelemetryIngestService from '#services/telemetry_ingest_service'
import { ingestTurnValidator } from '#validators/telemetry'

@inject()
export default class TelemetryIngestController {
  constructor(private readonly telemetryIngestService: TelemetryIngestService) {}

  async storeTurn({ request, response, serialize, authenticatedDevice }: HttpContext) {
    if (!authenticatedDevice) {
      throw new InvalidDeviceKeyException()
    }

    const payload = await request.validateUsing(ingestTurnValidator)
    const result = await this.telemetryIngestService.ingestTurn(payload, authenticatedDevice)
    const httpStatus = result.duplicate ? 200 : 201
    response.status(httpStatus)
    return serialize(result)
  }
}
