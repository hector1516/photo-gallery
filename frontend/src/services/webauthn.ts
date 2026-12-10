// WebAuthn service for passkey authentication
type PublicKeyCredentialCreationOptions = globalThis.PublicKeyCredentialCreationOptions
type PublicKeyCredentialRequestOptions = globalThis.PublicKeyCredentialRequestOptions
type PublicKeyCredential = globalThis.PublicKeyCredential

export class WebAuthnService {
  private baseUrl: string

  constructor(baseUrl: string = '') {
    this.baseUrl = baseUrl
  }

  async getRegistrationOptions(): Promise<PublicKeyCredentialCreationOptions> {
    const response = await fetch(`${this.baseUrl}/api/passkey/register/options`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })

    if (!response.ok) {
      throw new Error('Error obteniendo opciones de registro')
    }

    const data = await response.json()
    return {
      ...data,
      challenge: this.base64UrlToBuffer(data.challenge),
      user: {
        ...data.user,
        id: this.base64UrlToBuffer(data.user.id),
      },
      pubKeyCredParams: data.pubKeyCredParams,
      rp: data.rp,
    }
  }

  async registerCredential(options: PublicKeyCredentialCreationOptions): Promise<PublicKeyCredential> {
    const credential = await navigator.credentials.create({
      publicKey: options,
    })

    return credential as unknown as PublicKeyCredential
  }

  async getAuthenticationOptions(): Promise<PublicKeyCredentialRequestOptions> {
    const response = await fetch(`${this.baseUrl}/api/passkey/login/options`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })

    if (!response.ok) {
      throw new Error('Error obteniendo opciones de autenticación')
    }

    const data = await response.json()
    return {
      ...data,
      challenge: this.base64UrlToBuffer(data.challenge),
      allowCredentials: data.allowCredentials?.map((cred: any) => ({
        ...cred,
        id: this.base64UrlToBuffer(cred.id),
      })),
    }
  }

  async authenticate(options: PublicKeyCredentialRequestOptions): Promise<PublicKeyCredential> {
    const credential = await navigator.credentials.get({
      publicKey: options,
    })

    return credential as unknown as PublicKeyCredential
  }

  async verifyAuthentication(credential: PublicKeyCredential): Promise<{ token: string; user: any }> {
    const response = credential.response as AuthenticatorAssertionResponse
    const body = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: {
          id: credential.id,
          rawId: this.bufferToBase64Url(credential.rawId),
          response: {
            clientDataJSON: this.bufferToBase64Url(response.clientDataJSON),
            authenticatorData: this.bufferToBase64Url(response.authenticatorData),
            signature: this.bufferToBase64Url(response.signature),
            userHandle: response.userHandle
              ? this.bufferToBase64Url(response.userHandle)
              : undefined,
          },
          type: credential.type,
        },
      })
    }

    const verifyResponse = await fetch('/api/passkey/login/verify', body)

    if (!verifyResponse.ok) {
      const error = await verifyResponse.json().catch(() => ({ detail: 'Error verificando autenticación' }))
      throw new Error(error.detail || 'Error verificando autenticación')
    }

    return verifyResponse.json()
  }

  private base64UrlToBuffer(base64Url: string): ArrayBuffer {
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const binary = atob(padded)
    const buffer = new ArrayBuffer(binary.length)
    const view = new Uint8Array(buffer)
    for (let i = 0; i < binary.length; i++) {
      view[i] = binary.charCodeAt(i)
    }
    return buffer
  }

  private bufferToBase64Url(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer)
    let binary = ''
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  }
}

export const webauthn = new WebAuthnService()
export type { PublicKeyCredentialCreationOptions, PublicKeyCredentialRequestOptions, PublicKeyCredential }