// WebAuthn service for passkey authentication
//
// Las passkeys son las de Admon/Field (tabla compartida HUB_Passkeys, rpId
// raíz `ecc-sa.com.mx`). El backend responde `{ options, state }`: el `state`
// es el challenge firmado (JWT) y debe volver en la verificación.
type PublicKeyCredentialCreationOptions = globalThis.PublicKeyCredentialCreationOptions
type PublicKeyCredentialRequestOptions = globalThis.PublicKeyCredentialRequestOptions
type PublicKeyCredential = globalThis.PublicKeyCredential

interface PasskeyOptions<T> {
  options: T
  state: string
}

export class WebAuthnService {
  private baseUrl: string

  constructor(baseUrl: string = '') {
    this.baseUrl = baseUrl
  }

  async getRegistrationOptions(): Promise<PasskeyOptions<PublicKeyCredentialCreationOptions>> {
    const response = await fetch(`${this.baseUrl}/api/passkey/register/options`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })

    if (!response.ok) {
      throw new Error('Error obteniendo opciones de registro')
    }

    const data = await response.json()
    const options = data.options
    return {
      options: {
        ...options,
        challenge: this.base64UrlToBuffer(options.challenge),
        user: {
          ...options.user,
          id: this.base64UrlToBuffer(options.user.id),
        },
        pubKeyCredParams: options.pubKeyCredParams,
        rp: options.rp,
      },
      state: data.state,
    }
  }

  async registerCredential(options: PublicKeyCredentialCreationOptions): Promise<PublicKeyCredential> {
    const credential = await navigator.credentials.create({
      publicKey: options,
    })

    return credential as unknown as PublicKeyCredential
  }

  async getAuthenticationOptions(): Promise<PasskeyOptions<PublicKeyCredentialRequestOptions>> {
    const response = await fetch(`${this.baseUrl}/api/passkey/login/options`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })

    if (!response.ok) {
      throw new Error('Error obteniendo opciones de autenticación')
    }

    const data = await response.json()
    const options = data.options
    return {
      options: {
        ...options,
        challenge: this.base64UrlToBuffer(options.challenge),
        allowCredentials: options.allowCredentials?.map((cred: any) => ({
          ...cred,
          id: this.base64UrlToBuffer(cred.id),
        })),
      },
      state: data.state,
    }
  }

  async authenticate(options: PublicKeyCredentialRequestOptions): Promise<PublicKeyCredential> {
    const credential = await navigator.credentials.get({
      publicKey: options,
    })

    return credential as unknown as PublicKeyCredential
  }

  async verifyAuthentication(
    credential: PublicKeyCredential,
    state: string
  ): Promise<{ token: string; user: any }> {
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
        state,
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
