import { useState, useCallback } from 'react'

// Type definitions for WebAuthn
interface PublicKeyCredentialCreationOptions {
  challenge: BufferSource
  rp: { name: string; id?: string }
  user: { id: BufferSource; name: string; displayName: string }
  pubKeyCredParams: { type: 'public-key'; alg: number }[]
  authenticatorSelection?: {
    authenticatorAttachment?: 'platform' | 'cross-platform'
    requireResidentKey?: boolean
    userVerification?: 'required' | 'preferred' | 'discouraged'
  }
  timeout?: number
  attestation?: 'none' | 'indirect' | 'direct'
}

interface PublicKeyCredentialRequestOptions {
  challenge: BufferSource
  timeout?: number
  rpId?: string
  allowCredentials?: PublicKeyCredentialDescriptor[]
  userVerification?: 'required' | 'preferred' | 'discouraged'
}

interface PublicKeyCredentialDescriptor {
  type: 'public-key'
  id: BufferSource
  transports?: ('usb' | 'nfc' | 'ble' | 'internal')[]
}

interface AuthenticatorAttestationResponse extends AuthenticatorResponse {
  clientDataJSON: ArrayBuffer
  attestationObject: ArrayBuffer
}

interface AuthenticatorAssertionResponse extends AuthenticatorResponse {
  clientDataJSON: ArrayBuffer
  authenticatorData: ArrayBuffer
  signature: ArrayBuffer
  userHandle?: ArrayBuffer
}

interface PublicKeyCredential {
  id: string
  rawId: ArrayBuffer
  response: AuthenticatorAttestationResponse | AuthenticatorAssertionResponse
  type: 'public-key'
}

export function useWebAuthn() {
  const [isSupported, setIsSupported] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Check if WebAuthn is supported
  useState(() => {
    const supported =
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    setIsSupported(supported)
  }, [])

  const checkAvailability = useCallback(async () => {
    if (!isSupported) return false

    try {
      const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
      return available
    } catch {
      return false
    }
  }, [isSupported])

  const register = useCallback(async (options: PublicKeyCredentialCreationOptions): Promise<PublicKeyCredential> => {
    setLoading(true)
    setError(null)

    try {
      const credential = await navigator.credentials.create({
        publicKey: {
          ...options,
          challenge: new Uint8Array(options.challenge),
          user: {
            ...options.user,
            id: new Uint8Array(options.user.id),
          },
        },
      })

      return credential as unknown as PublicKeyCredential
    } catch (error: any) {
      setError(error.message || 'Error al registrar Passkey')
      throw error
    } finally {
      setLoading(false)
    }
  }, [])

  const authenticate = useCallback(async (options: PublicKeyCredentialRequestOptions): Promise<PublicKeyCredential> => {
    setLoading(true)
    setError(null)

    try {
      const credential = await navigator.credentials.get({
        publicKey: {
          ...options,
          challenge: new Uint8Array(options.challenge),
        },
      })

      return credential as unknown as PublicKeyCredential
    } catch (error: any) {
      setError(error.message || 'Error al autenticar con Passkey')
      throw error
    } finally {
      setLoading(false)
    }
  }, [])

  const isAvailable = useCallback(async () => {
    if (!isSupported) return false
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
    } catch {
      return false
    }
  }, [isSupported])

  return {
    isSupported,
    loading,
    error,
    register,
    authenticate,
    isAvailable,
  }
}

import { useState, useCallback } from 'react'