import encryption from '@adonisjs/core/services/encryption'

/**
 * Authenticated symmetric encryption wrapper used to temporarily protect
 * newly minted device keys between browser approval and CLI code exchange.
 */
export default class DeviceAuthSecretCipher {
  encrypt(plaintext: string): string {
    return encryption.encrypt(plaintext)
  }

  decrypt(ciphertext: string): string | null {
    return encryption.decrypt<string>(ciphertext)
  }
}
