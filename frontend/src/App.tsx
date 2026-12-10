import { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Camera, Images, LogOut, Sparkles } from 'lucide-react'
import { CameraView } from './components/CameraView'
import { Gallery } from './components/Gallery'
import { PasskeyLogin } from './components/PasskeyLogin'
import { useStore } from './store/useStore'
import { useCamera } from './hooks/useCamera'
import { useWebAuthn } from './hooks/useWebAuthn'
import { webauthn } from './services/webauthn'
import { api } from './services/api'

type View = 'main' | 'camera' | 'gallery'

function todayISO(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().split('T')[0]
}

function App() {
  const { token, user, setToken, setUser, logout, photos, setPhotos, loading, setLoading } = useStore()
  const { startCamera, stopCamera, capturePhoto, cameraActive, videoRef, stream, facingMode, setFacingMode } = useCamera()
  const { isSupported: passkeySupported } = useWebAuthn()
  const [view, setView] = useState<View>('main')
  const [showEffects, setShowEffects] = useState(true)

  const loadPhotos = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getPhotos(todayISO())
      setPhotos(data.photos || [])
    } catch (error) {
      console.error('Failed to load photos:', error)
    } finally {
      setLoading(false)
    }
  }, [setLoading, setPhotos])

  useEffect(() => {
    if (token) {
      api.setToken(token)
      loadPhotos()
    }
  }, [token, loadPhotos])

  const handleLogin = async (email: string, password: string) => {
    const data = await api.login(email, password)
    api.setToken(data.token)
    setToken(data.token)
    setUser(data.user)
    setView('main')
  }

  const handlePasskeyLogin = async () => {
    try {
      const { options, state } = await webauthn.getAuthenticationOptions()
      const credential = await webauthn.authenticate(options)
      const data = await webauthn.verifyAuthentication(credential, state)
      api.setToken(data.token)
      setToken(data.token)
      setUser(data.user)
      setView('main')
    } catch (error: any) {
      throw new Error(error.message || 'No se pudo iniciar sesión con Passkey')
    }
  }

  const handleOpenCamera = async () => {
    setView('camera')
    await startCamera(facingMode)
  }

  const handleCloseCamera = () => {
    stopCamera()
    setView('main')
  }

  const handleCapture = async () => {
    if (!token) return
    const blob = await capturePhoto()
    if (!blob) return
    await api.uploadPhoto(blob, token)
    await loadPhotos()
  }

  const handlePhotoDelete = async (photoId: number) => {
    if (!confirm('¿Eliminar esta foto?')) return
    await api.deletePhoto(photoId)
    setPhotos(photos.filter((p) => p.id !== photoId))
  }

  const handleLogout = () => {
    logout()
    stopCamera()
    setView('main')
  }

  if (!token) {
    return (
      <PasskeyLogin
        onLogin={handleLogin}
        onPasskeyLogin={handlePasskeyLogin}
        passkeySupported={passkeySupported}
      />
    )
  }

  return (
    <div className="min-h-screen bg-surface-50 dark:bg-surface-950 transition-colors duration-300">
      <header className="sticky top-0 z-40 glass-strong border-b border-surface-200 dark:border-surface-700">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.6, ease: [0.34, 1.56, 0.64, 1] }}
                className="p-2 bg-gradient-to-br from-eccsa-500 to-eccsa-700 rounded-xl"
              >
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.2A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.2A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </motion.div>
              <div>
                <h1 className="text-xl font-bold text-surface-900 dark:text-white">Galería ECCSA</h1>
                <p className="text-xs text-surface-500 dark:text-surface-400">Comparte momentos, sin autoría</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {user && (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-100 dark:bg-surface-800">
                  <div className="w-6 h-6 rounded-full bg-eccsa-500 flex items-center justify-center text-white text-xs font-medium">
                    {user.nombre?.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-surface-700 dark:text-surface-300">
                    {user.nombre}
                  </span>
                </div>
              )}
              <button
                onClick={handleLogout}
                className="btn-ghost p-2 rounded-xl"
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          {view === 'main' && (
            <motion.section
              key="main"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mb-8"
              aria-label="Acciones principales"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
                <motion.button
                  onClick={handleOpenCamera}
                  disabled={loading}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="group relative h-40 sm:h-48 rounded-2xl overflow-hidden bg-gradient-to-br from-eccsa-500 to-eccsa-700 text-white font-semibold text-lg flex flex-col items-center justify-center p-6 border border-eccsa-500/20"
                  style={{ boxShadow: '0 10px 40px -10px rgba(14, 165, 233, 0.4)' }}
                >
                  <Camera className="w-10 h-10 mb-2 opacity-90" />
                  <span className="text-xl font-semibold">Tomar foto</span>
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Cámara trasera</span>
                    <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Efectos WebGL</span>
                  </div>
                </motion.button>

                <motion.button
                  onClick={() => { setView('gallery'); loadPhotos() }}
                  disabled={loading}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="group relative h-40 sm:h-48 rounded-2xl overflow-hidden bg-gradient-to-br from-purple-500 to-purple-700 text-white font-semibold text-lg flex flex-col items-center justify-center p-6 border border-purple-500/20"
                  style={{ boxShadow: '0 10px 40px -10px rgba(168, 85, 247, 0.4)' }}
                >
                  <Sparkles className="w-10 h-10 mb-2 opacity-90" />
                  <span className="text-xl font-semibold">Galería (hoy)</span>
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Fotos de hoy</span>
                    <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Animaciones</span>
                  </div>
                </motion.button>
              </div>

              <div className="mt-4 flex justify-center">
                <button
                  onClick={() => { setView('gallery'); loadPhotos() }}
                  className="inline-flex items-center gap-2 text-sm text-surface-500 hover:text-eccsa-500 transition-colors"
                >
                  <Images className="w-4 h-4" />
                  Ver fotos de hoy
                </button>
              </div>
            </motion.section>
          )}

          {view === 'gallery' && (
            <motion.section
              key="gallery"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <Gallery
                photos={photos}
                onDelete={handlePhotoDelete}
                loading={loading}
                onRefresh={loadPhotos}
                onBack={() => setView('main')}
                onCamera={handleOpenCamera}
              />
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {cameraActive && (
          <CameraView
            key="camera"
            videoRef={videoRef}
            stream={stream}
            facingMode={facingMode}
            onCapture={handleCapture}
            onClose={handleCloseCamera}
            onSwitchCamera={() => setFacingMode(facingMode === 'environment' ? 'user' : 'environment')}
            showEffects={showEffects}
            onToggleEffects={() => setShowEffects((value) => !value)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
