import { inject } from '@adonisjs/core'
import type { AuthSessionDto, LoginDto, SignupDto } from '#dtos/auth_dto'
import type User from '#models/user'
import UserRepository from '#repositories/user_repository'

@inject()
export default class AuthService {
  constructor(private readonly userRepository: UserRepository) {}

  async signup(dto: SignupDto): Promise<AuthSessionDto> {
    const user = await this.userRepository.create(dto)
    const token = await this.userRepository.issueAccessToken(user)
    return { user, token }
  }

  async login(dto: LoginDto): Promise<AuthSessionDto> {
    const user = await this.userRepository.verifyCredentials(dto.email, dto.password)
    const token = await this.userRepository.issueAccessToken(user)
    return { user, token }
  }

  async logout(user: User): Promise<void> {
    await this.userRepository.revokeCurrentAccessToken(user)
  }
}
