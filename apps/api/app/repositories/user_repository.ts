import type { SignupDto } from '#dtos/auth_dto'
import User from '#models/user'

/**
 * Control-plane relational repository for User and access-token persistence (PostgreSQL / Lucid).
 * Services MUST access Lucid models through repositories rather than querying models directly.
 */
export default class UserRepository {
  async create(payload: SignupDto): Promise<User> {
    return User.create(payload)
  }

  async verifyCredentials(email: string, password: string): Promise<User> {
    return User.verifyCredentials(email, password)
  }

  async issueAccessToken(user: User): Promise<string> {
    const token = await User.accessTokens.create(user)
    return token.value!.release()
  }

  async revokeCurrentAccessToken(user: User): Promise<void> {
    if (user.currentAccessToken) {
      await User.accessTokens.delete(user, user.currentAccessToken.identifier)
    }
  }
}
