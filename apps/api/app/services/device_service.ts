import { randomUUID } from 'node:crypto'
import { inject } from '@adonisjs/core'
import type {
  CreateDeviceRequest,
  CreateDeviceResponse,
  DeviceKind,
  DeviceListResponse,
  DeviceStatus,
  DeviceSummary,
  RotateDeviceKeyResponse,
  UpdateDeviceRequest,
} from '@toktaken/shared'
import { DateTime } from 'luxon'
import DeviceKeyGenerator from '#auth/device/device_key_generator'
import type { ListDevicesFilterDto, UpdateDeviceRecordDto } from '#dtos/device_dto'
import { OrganizationAccessDeniedException } from '#exceptions/auth_exception'
import {
  DeviceAccessDeniedException,
  DeviceAlreadyRevokedException,
  DeviceNotFoundException,
} from '#exceptions/device_exception'
import type Device from '#models/device'
import DeviceRepository from '#repositories/device_repository'
import OrganizationRepository from '#repositories/organization_repository'
import DeviceAuthService from '#services/device_auth_service'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import { RealtimeTelemetryStoreContract } from '#telemetry/realtime/realtime_store_contract'

const VALID_DEVICE_KINDS: ReadonlySet<DeviceKind> = new Set([
  'desktop',
  'mac',
  'server',
  'vm',
  'other',
])
const ORG_ADMIN_ROLES: ReadonlySet<string> = new Set(['owner', 'admin'])

@inject()
export default class DeviceService {
  constructor(
    private readonly deviceRepository: DeviceRepository,
    private readonly organizationRepository: OrganizationRepository,
    private readonly keyGenerator: DeviceKeyGenerator,
    private readonly telemetryStore: TelemetryStoreContract,
    private readonly deviceAuthService: DeviceAuthService,
    private readonly realtimeStore: RealtimeTelemetryStoreContract
  ) {}

  async listDevices(
    userId: number,
    filter: ListDevicesFilterDto = {}
  ): Promise<DeviceListResponse> {
    if (filter.organizationId !== undefined && filter.organizationId !== null) {
      const membership = await this.organizationRepository.findMembership(
        filter.organizationId,
        userId
      )
      if (!membership) {
        throw new OrganizationAccessDeniedException(filter.organizationId)
      }

      const devices = await this.deviceRepository.listByOrganization(
        filter.organizationId,
        filter.status
      )
      return {
        devices: devices.map((device) => this.toSummary(device)),
      }
    }

    const devices = await this.deviceRepository.listPersonalByOwner(userId, filter.status)
    return {
      devices: devices.map((device) => this.toSummary(device)),
    }
  }

  async getDevice(userId: number, deviceId: string): Promise<DeviceSummary> {
    const device = await this.deviceRepository.findById(deviceId)
    if (!device) {
      throw new DeviceNotFoundException(deviceId)
    }

    await this.assertReadAccess(userId, device)
    return this.toSummary(device)
  }

  async createDevice(userId: number, payload: CreateDeviceRequest): Promise<CreateDeviceResponse> {
    const organizationId = payload.organizationId ?? null

    if (organizationId !== null) {
      const membership = await this.organizationRepository.findMembership(organizationId, userId)
      if (!membership || !ORG_ADMIN_ROLES.has(membership.role)) {
        throw new OrganizationAccessDeniedException(organizationId)
      }
    }

    const generatedKey = this.keyGenerator.generate()
    const device = await this.deviceRepository.create({
      id: randomUUID(),
      ownerUserId: userId,
      organizationId,
      name: payload.name.trim(),
      kind: payload.kind,
      description: normalizeOptionalText(payload.description),
      status: 'active',
      keyPrefix: generatedKey.keyPrefix,
      keyHash: generatedKey.keyHash,
    })

    return {
      device: this.toSummary(device),
      deviceKey: generatedKey.rawKey,
    }
  }

  async updateDevice(
    userId: number,
    deviceId: string,
    payload: UpdateDeviceRequest
  ): Promise<DeviceSummary> {
    const device = await this.findAndAuthorizeWrite(userId, deviceId)
    const patch: UpdateDeviceRecordDto = {}

    if (payload.name !== undefined) {
      patch.name = payload.name.trim()
    }
    if (payload.kind !== undefined) {
      patch.kind = payload.kind
    }
    if (payload.description !== undefined) {
      patch.description = normalizeOptionalText(payload.description)
    }

    const updated = await this.deviceRepository.update(device, patch)
    this.deviceAuthService.invalidateDevice(updated.id, { disconnectSockets: false })
    return this.toSummary(updated)
  }

  async rotateDeviceKey(userId: number, deviceId: string): Promise<RotateDeviceKeyResponse> {
    const device = await this.findAndAuthorizeWrite(userId, deviceId)
    if (device.status === 'revoked' || device.revokedAt !== null) {
      throw new DeviceAlreadyRevokedException(deviceId)
    }

    const generatedKey = this.keyGenerator.generate()
    const updated = await this.deviceRepository.rotateKey(device, {
      keyPrefix: generatedKey.keyPrefix,
      keyHash: generatedKey.keyHash,
      keyRotatedAt: DateTime.utc(),
    })
    this.deviceAuthService.invalidateDevice(updated.id, { disconnectSockets: true })

    return {
      device: this.toSummary(updated),
      deviceKey: generatedKey.rawKey,
    }
  }

  async revokeDevice(userId: number, deviceId: string): Promise<DeviceSummary> {
    const device = await this.findAndAuthorizeWrite(userId, deviceId)
    if (device.status === 'revoked' || device.revokedAt !== null) {
      throw new DeviceAlreadyRevokedException(deviceId)
    }

    const updated = await this.deviceRepository.revoke(device, DateTime.utc())
    this.deviceAuthService.invalidateDevice(updated.id, { disconnectSockets: true })
    return this.toSummary(updated)
  }

  async deleteDevice(userId: number, deviceId: string): Promise<void> {
    const device = await this.findAndAuthorizeWrite(userId, deviceId)
    await this.telemetryStore.deleteByDevice(device.id)
    this.realtimeStore.evictByDevice(device.id)
    await this.deviceRepository.delete(device)
    this.deviceAuthService.invalidateDevice(device.id, { disconnectSockets: true })
  }

  private async assertReadAccess(userId: number, device: Device): Promise<void> {
    if (device.organizationId !== null && device.organizationId !== undefined) {
      const membership = await this.organizationRepository.findMembership(
        device.organizationId,
        userId
      )
      if (!membership) {
        throw new DeviceAccessDeniedException(device.id)
      }
      return
    }

    if (device.ownerUserId !== userId) {
      throw new DeviceAccessDeniedException(device.id)
    }
  }

  private async findAndAuthorizeWrite(userId: number, deviceId: string): Promise<Device> {
    const device = await this.deviceRepository.findById(deviceId)
    if (!device) {
      throw new DeviceNotFoundException(deviceId)
    }

    if (device.organizationId !== null && device.organizationId !== undefined) {
      const membership = await this.organizationRepository.findMembership(
        device.organizationId,
        userId
      )
      if (!membership || !ORG_ADMIN_ROLES.has(membership.role)) {
        throw new DeviceAccessDeniedException(deviceId)
      }
      return device
    }

    if (device.ownerUserId !== userId) {
      throw new DeviceAccessDeniedException(deviceId)
    }

    return device
  }

  private toSummary(device: Device): DeviceSummary {
    const organizationId = device.organizationId ?? null

    return {
      id: device.id,
      name: device.name,
      kind: normalizeDeviceKind(device.kind),
      description: device.description ?? null,
      status: normalizeDeviceStatus(device.status),
      scopeType: organizationId === null ? 'personal' : 'organization',
      organizationId,
      keyPrefix: device.keyPrefix,
      keyRotatedAt: device.keyRotatedAt?.toISO() ?? null,
      lastSeenAt: device.lastSeenAt?.toISO() ?? null,
      clientVersion: device.clientVersion ?? null,
      revokedAt: device.revokedAt?.toISO() ?? null,
      createdAt: device.createdAt.toISO() ?? new Date().toISOString(),
      updatedAt: device.updatedAt?.toISO() ?? null,
    }
  }
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeDeviceKind(kind: string): DeviceKind {
  return VALID_DEVICE_KINDS.has(kind as DeviceKind) ? (kind as DeviceKind) : 'other'
}

function normalizeDeviceStatus(status: string): DeviceStatus {
  return status === 'revoked' ? 'revoked' : 'active'
}
