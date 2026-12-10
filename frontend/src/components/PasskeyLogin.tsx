'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, Lock, Fingerprint, Eye, EyeOff, Smartphone, Monitor, Fingerprint as FingerprintIcon, AlertCircle, Sparkles } from 'lucide-react'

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
      if (loginMethod === 'password') {
        await onLogin(email, password)
      } else {
        await onPasskeyLogin()
      }
    } catch (error: any) {
      setError(error.message || 'Error al iniciar sesión')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-surface-50 via-white to-eccsa-50 dark:from-surface-950 dark:via-surface-900 dark:to-eccsa-950/20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
        className="w-full max-w-md"
      >
        {/* Logo & Brand */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="text-center mb-10"
        >
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: 0.6, ease: [0.34, 1.56, 0.64, 1] }}
            className="inline-flex p-4 bg-gradient-to-br from-eccsa-500 to-eccsa-700 rounded-2xl shadow-xl shadow-eccsa-500/30 mb-6"
          >
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.2A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.2A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </motion.div>
          <h1 className="mt-4 text-2xl font-bold text-surface-900 dark:text-white">Galería ECCSA</h1>
          <p className="mt-2 text-surface-500 dark:text-surface-400">
            Galería fotográfica compartida sin autoría
          </p>
        </motion.div>

        {/* Login Method Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="mb-6"
        >
          <div className="flex gap-2 bg-surface-100 dark:bg-surface-800 rounded-xl p-1">
            <button
              onClick={() => setLoginMethod('password')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                loginMethod === 'password'
                  ? 'bg-white dark:bg-surface-800 text-surface-900 dark:text-white shadow-lg'
                  : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300'
              }`}
            >
              <Lock className="w-5 h-5" />
              <span>Contraseña</span>
            </button>
            {passkeySupported && (
              <button
                onClick={() => setLoginMethod('passkey')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  loginMethod === 'passkey'
                    ? 'bg-purple-500 text-white shadow-lg shadow-purple-500/30'
                    : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300'
                }`}
              >
                <FingerprintIcon className="w-5 h-5" />
                <span>Passkey</span>
              </button>
            )}
          </div>
        </motion.div>

        {/* Error Message */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/50"
            >
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-sm">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Password Login Form */}
        <AnimatePresence mode="wait">
          {loginMethod === 'password' && (
            <motion.form
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input pl-12"
                    placeholder="tu@ecc-sa.com.mx"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input pl-12 pr-12"
                    placeholder="••••••••"
                    required
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600 dark:hover:text-surface-300"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={isLoading || !email || !password}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn-primary w-full py-3.5 mt-2"
                disabled={isLoading || !email || !password}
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
              </motion.button>

              <p className="text-center text-sm text-surface-500 dark:text-surface-400">
                Solo dominios <span className="font-medium">@ecc-ssa.com.mx</span> y <span className="font-medium">@ecc-sa.com.mx</span>
              </p>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Passkey Login */}
        <AnimatePresence mode="wait">
          {loginMethod === 'passkey' && passkeySupported && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="text-center py-8">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', damping: 15, stiffness: 200 }}
                  className="inline-flex p-6 bg-gradient-to-br from-purple-500 to-purple-700 rounded-2xl shadow-xl shadow-purple-500/30 mb-6"
                >
                  <FingerprintIcon className="w-14 h-14 text-white" />
                </motion.div>
                <h3 className="text-xl font-bold text-surface-900 dark:text-white mb-2">
                  Iniciar sesión con Passkey
                </h3>
                <p className="text-surface-500 dark:text-surface-400 max-w-xs mx-auto">
                  Usa tu huella, Face ID o PIN del dispositivo. Sin contraseñas que recordar.
                </p>
              </div>

              <motion.button
                onClick={onPasskeyLogin}
                disabled={isLoading}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn-primary w-full py-4 bg-gradient-to-r from-purple-500 to-purple-700"
                disabled={isLoading}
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
                    <FingerprintIcon className="w-5 h-5 mr-2" />
                    Continuar con Passkey
                  </>
                )}
              </motion.button>

              <p className="text-center text-xs text-surface-500 dark:text-surface-400">
                Usa tu huella digital, Face ID, Windows Hello o PIN del dispositivo
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Device compatibility notice */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.3 }}
          className="mt-8 p-4 rounded-xl bg-eccsa-50 dark:bg-eccsa-900/30 border border-eccsa-200 dark:border-eccsa-800"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-eccsa-100 dark:bg-eccsa-900/50 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-eccsa-600 dark:text-eccsa-400" />
            </div>
            <div>
              <h4 className="font-semibold text-surface-900 dark:text-white mb-1">
                ¿Primera vez?
              </h4>
              <p className="text-sm text-surface-600 dark:text-surface-400">
                Si es tu primera vez, el sistema te guiará para registrar tu Passkey.
                Funciona en iOS 16+, Android 9+, Windows 10+ y macOS 13+.
              </p>
            </div>
          </div>
        </motion.div>
      </form>
    </motion.div>
  )
}

export default PasskeyLogin