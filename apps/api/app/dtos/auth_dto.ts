import type User from '#models/user'

export interface SignupDto {
  fullName: string | null
  email: string
  password: string
}

export interface LoginDto {
  email: string
  password: string
}

export interface AuthSessionDto {
  user: User
  token: string
}
