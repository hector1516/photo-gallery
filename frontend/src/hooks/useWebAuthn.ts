import { useState, useEffect, useCallback } from 'react'

function toArrayBuffer(source: BufferSource): ArrayBuffer {
  if (source instanceof ArrayBuffer) return source
  const view = source as ArrayBufferView
  return view.buffer.slice(
    view.byteOffset,
    view.byteOffset + view.byteLength
  ) as ArrayBuffer
}

export function useWebAuthn() {
  const [isSupported, setIsSupported] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Check if WebAuthn is supported
  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      typeof window.PublicKeyCredential !== 'undefined'
    setIsSupported(Boolean(supported))
  }, [])

  const isAvailable = useCallback(async () => {
    if (!isSupported) return false
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
    } catch {
      return false
    }
  }, [isSupported])

  const register = useCallback(
    async (options: PublicKeyCredentialCreationOptions): Promise<PublicKeyCredential> => {
      setLoading(true)
      setError(null)

      try {
        const credential = await navigator.credentials.create({
          publicKey: {
            ...options,
            challenge: toArrayBuffer(options.challenge),
            user: {
              ...options.user,
              id: toArrayBuffer(options.user.id),
            },
          },
        })

        if (!credential) throw new Error('No se pudo crear la credencial')
        return credential as PublicKeyCredential
      } catch (err: any) {
        setError(err.message || 'Error al registrar Passkey')
        throw err
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const authenticate = useCallback(
    async (options: PublicKeyCredentialRequestOptions): Promise<PublicKeyCredential> => {
      setLoading(true)
      setError(null)

      try {
        const credential = await navigator.credentials.get({
          publicKey: {
            ...options,
            challenge: toArrayBuffer(options.challenge),
          },
        })

        if (!credential) throw new Error('No se pudo autenticar')
        return credential as PublicKeyCredential
      } catch (err: any) {
        setError(err.message || 'Error al autenticar con Passkey')
        throw err
      } finally {
        setLoading(false)
      }
    },
    []
  )

  return {
    isSupported,
    loading,
    error,
    register,
    authenticate,
    isAvailable,
  }
}
