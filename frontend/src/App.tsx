import { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Camera, Images, RefreshCw } from 'lucide-react'
import { AppBanner } from './components/AppBanner'
import { FirstRunNote } from './components/FirstRunNote'
import { CameraView } from './components/CameraView'
import { Gallery } from './components/Gallery'
import { PasskeyLogin } from './components/PasskeyLogin'
import { useStore } from './store/useStore'
import { useCamera } from './hooks/useCamera'
import { useWebAuthn } from './hooks/useWebAuthn'
import { webauthn } from './services/webauthn'
import { api } from './services/api'

type View = 'main' | 'gallery'

function todayISO(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().split('T')[0]
}

function App() {
  const { token, user, setToken, setUser, logout, photos, setPhotos, loading, setLoading } = useStore()
  const {
    startCamera,
    stopCamera,
    capturePhoto,
    cameraActive,
    videoRef,
    stream,
    facingMode,
    error: cameraError,
    starting: cameraStarting,
    switchCamera,
  } = useCamera()
  const { isSupported: passkeySupported } = useWebAuthn()

  const [view, setView] = useState<View>('main')
  const [cameraStatus, setCameraStatus] = useState<'idle' | 'starting' | 'error'>('idle')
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
  }

  const handlePasskeyLogin = async () => {
    const { options, state } = await webauthn.getAuthenticationOptions()
    const credential = await webauthn.authenticate(options)
    const data = await webauthn.verifyAuthentication(credential, state)
    api.setToken(data.token)
    setToken(data.token)
    setUser(data.user)
  }

  const handleOpenCamera = async () => {
    setCameraStatus('starting')
    const ok = await startCamera(facingMode)
    setCameraStatus(ok ? 'idle' : 'error')
  }

  const handleCloseCamera = () => {
    stopCamera()
    setCameraStatus('idle')
  }

  const handleSwitchCamera = async () => {
    const ok = await switchCamera()
    if (!ok) setCameraStatus('error')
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
    setCameraStatus('idle')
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
    <div className="min-h-screen bg-paper-50 text-ink-800">
      <AppBanner user={user} onLogout={handleLogout} />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <AnimatePresence mode="wait">
          {view === 'main' && (
            <motion.section
              key="main"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              aria-label="Acciones principales"
            >
              <FirstRunNote />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  onClick={handleOpenCamera}
                  disabled={cameraStarting}
                  className="group card p-6 text-left transition-shadow duration-150 hover:shadow-md focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-control bg-teal-100 text-teal-700">
                      <Camera className="w-5 h-5" />
                    </span>
                    <span className="font-display text-xl text-ink-900">Tomar foto</span>
                  </div>
                  <p className="btn-hint">
                    Abre la cámara y sube la foto al instante. No se guarda en tu teléfono.
                  </p>
                </button>

                <button
                  onClick={() => { setView('gallery'); loadPhotos() }}
                  disabled={loading}
                  className="group card p-6 text-left transition-shadow duration-150 hover:shadow-md focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-control bg-paper-200 text-ink-700">
                      <Images className="w-5 h-5" />
                    </span>
                    <span className="font-display text-xl text-ink-900">Galería de hoy</span>
                  </div>
                  <p className="btn-hint">
                    Mira las fotos que el equipo subió hoy.
                  </p>
                </button>
              </div>

              {cameraStatus === 'starting' && (
                <div className="mt-6 flex items-center gap-3 rounded-card border border-ink-200 bg-paper-100 px-4 py-3 text-sm text-ink-600">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Activando la cámara…
                </div>
              )}

              {cameraStatus === 'error' && (
                <div className="mt-6 rounded-card border border-rojo-300 bg-rojo-50 px-4 py-4">
                  <p className="text-sm font-medium text-rojo-600">{cameraError || 'No se pudo abrir la cámara.'}</p>
                  <div className="mt-3 flex gap-2">
                    <button onClick={handleOpenCamera} className="btn-secondary text-sm">
                      Reintentar
                    </button>
                    <button onClick={() => setCameraStatus('idle')} className="btn-ghost text-sm">
                      Cerrar
                    </button>
                  </div>
                </div>
              )}
            </motion.section>
          )}

          {view === 'gallery' && (
            <motion.section
              key="gallery"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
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

      {cameraActive && (
        <CameraView
          videoRef={videoRef}
          stream={stream}
          facingMode={facingMode}
          onCapture={handleCapture}
          onClose={handleCloseCamera}
          onSwitchCamera={handleSwitchCamera}
          showEffects={showEffects}
          onToggleEffects={() => setShowEffects((value) => !value)}
        />
      )}
    </div>
  )
}

export default App
