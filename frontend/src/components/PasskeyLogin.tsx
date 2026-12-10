'use client'

import { useState } from 'react'
import { Mail, Lock, Fingerprint, Eye, EyeOff, AlertCircle } from 'lucide-react'

interface PasskeyLoginProps {
  onLogin: (email: string, password: string) => Promise<void>
  onPasskeyLogin: () => Promise<void>
  passkeySupported: boolean
}

export function PasskeyLogin({
  onLogin,
  onPasskeyLogin,
  passkeySupported,
}: PasskeyLoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [loginMethod, setLoginMethod] = useState<'password' | 'passkey'>('password')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)
    try {
      await onLogin(email, password)
    } catch (err: any) {
      setError(err?.message || 'Error al iniciar sesión')
    } finally {
      setIsLoading(false)
    }
  }

  const handlePasskey = async () => {
    setError('')
    setIsLoading(true)
    try {
      await onPasskeyLogin()
    } catch (err: any) {
      setError(err?.message || 'Error al iniciar sesión')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-paper-50">
      <div className="w-full max-w-md bg-white rounded-card border border-ink-200 p-6 sm:p-8">
        {/* Identity */}
        <div className="text-center mb-8">
          <img
            src="/brand/camara-retro.png"
            alt="Galería ECCSA"
            className="h-16 w-auto mx-auto mb-4"
          />
          <h1 className="font-display text-2xl text-ink-900">Galería ECCSA</h1>
          <p className="text-sm text-ink-500 mt-1">
            Galería fotográfica compartida sin autoría
          </p>
        </div>

        {/* Tab switch */}
        {passkeySupported && (
          <div className="flex gap-1 bg-paper-100 rounded-control p-1 mb-6">
            <button
              type="button"
              onClick={() => setLoginMethod('password')}
              className={`flex-1 px-4 py-2.5 rounded-control text-sm font-medium transition-colors ${
                loginMethod === 'password'
                  ? 'bg-teal-700 text-white'
                  : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              Contraseña
            </button>
            <button
              type="button"
              onClick={() => setLoginMethod('passkey')}
              className={`flex-1 px-4 py-2.5 rounded-control text-sm font-medium transition-colors ${
                loginMethod === 'passkey'
                  ? 'bg-teal-700 text-white'
                  : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              Passkey
            </button>
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div className="mb-4 p-3 rounded-control bg-rojo-100 text-rojo-600 text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Password form */}
        {loginMethod === 'password' && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink-700 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input pl-10"
                  placeholder="tu@ecc-sa.com.mx"
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-ink-700 mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pl-10 pr-10"
                  placeholder="••••••••"
                  required
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !email || !password}
              className="btn-primary w-full py-3.5 mt-2"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Entrando...
                </>
              ) : (
                'Ingresar con contraseña'
              )}
            </button>

            <p className="text-center text-sm text-ink-500">
              Solo dominios <span className="font-medium">@ecc-ssa.com.mx</span> y <span className="font-medium">@ecc-sa.com.mx</span>
            </p>
          </form>
        )}

        {/* Passkey view */}
        {loginMethod === 'passkey' && passkeySupported && (
          <div className="space-y-4">
            <div className="text-center py-6">
              <div className="w-16 h-16 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-4">
                <Fingerprint className="w-8 h-8 text-teal-700" />
              </div>
              <h3 className="font-display text-xl text-ink-900 mb-2">
                Iniciar sesión con Passkey
              </h3>
              <p className="text-sm text-ink-500 max-w-xs mx-auto">
                Usa tu huella, Face ID o PIN del dispositivo. Sin contraseñas que recordar.
              </p>
            </div>

            <button
              type="button"
              onClick={handlePasskey}
              disabled={isLoading}
              className="btn-primary w-full py-4"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Verificando...
                </>
              ) : (
                <>
                  <Fingerprint className="w-5 h-5 mr-2" />
                  Continuar con Passkey
                </>
              )}
            </button>

            <p className="text-center text-xs text-ink-500">
              Usa tu huella digital, Face ID, Windows Hello o PIN del dispositivo
            </p>
          </div>
        )}

        {/* Primera vez note */}
        <div className="mt-6 p-4 rounded-control bg-paper-100">
          <h4 className="font-display text-ink-900 mb-1">¿Primera vez?</h4>
          <p className="text-sm text-ink-600">
            Si es tu primera vez, el sistema te guiará para registrar tu Passkey. Funciona en iOS 16+, Android 9+, Windows 10+ y macOS 13+.
          </p>
        </div>
      </div>
    </div>
  )
}

export default PasskeyLogin