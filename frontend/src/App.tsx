import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CameraView } from './components/CameraView'
import { Gallery } from './components/Gallery'
import { PasskeyLogin } from './components/PasskeyLogin'
import { useStore } from './store/useStore'
import { useCamera } from './hooks/useCamera'
import { useWebAuthn } from './hooks/useWebAuthn'
import { api } from './services/api'
import { Camera, Gallery as GalleryIcon, LogOut, User, Sparkles } from 'lucide-react'

function App() {
  const { token, user, setToken, setUser, logout, photos, setPhotos, loading, setLoading } = useStore()
  const { startCamera, stopCamera, capturePhoto, cameraActive, videoRef, canvasRef, facingMode, setFacingMode } = useCamera()
  const { isSupported: passkeySupported, authenticate } = useWebAuthn()
  const [view, setView] = useState<'login' | 'main'>('login')
  const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo')
  const [showEffects, setShowEffects] = useState(false)

  // Check for existing token on mount
  useEffect(() => {
    const savedToken = localStorage.getItem('photo-gallery-token')
    const savedUser = localStorage.getItem('photo-gallery-user')
    if (savedToken && savedUser) {
      try {
        setToken(savedToken)
        setUser(JSON.parse(savedUser))
      } catch {
        localStorage.clear()
      }
    }
  }, [setToken, setUser])

  const handleLogin = async (email: string, password: string) => {
    try {
      const data = await api.login(email, password)
      setToken(data.token)
      setUser(data.user)
      localStorage.setItem('photo-gallery-token', data.token)
      localStorage.setItem('photo-gallery-user', JSON.stringify(data.user))
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Credenciales incorrectas')
    }
  }

  const handlePasskeyLogin = async () => {
    if (!passkeySupported) {
      alert('Tu navegador no soporta Passkeys')
      return
    }
    try {
      const data = await authenticate()
      setToken(data.token)
      setUser(data.user)
      localStorage.setItem('photo-gallery-token', data.token)
      localStorage.setItem('photo-gallery-user', JSON.stringify(data.user))
    } catch (error: any) {
      throw new Error(error.message || 'Error en Passkey')
    }
  }

  const handlePhotoUpload = async () => {
    if (!cameraActive) return
    try {
      await capturePhoto()
      // Refresh gallery after upload
      const today = new Date().toISOString().split('T')[0]
      const data = await api.getPhotos(today)
      // Photos will be updated via store
    } catch (error) {
      console.error('Upload failed:', error)
    }
  }

  const handlePhotoDelete = async (photoId: number) => {
    if (!confirm('¿Eliminar esta foto?')) return
    try {
      await api.deletePhoto(photoId)
      // Store will update via optimistic update or refetch
    } catch (error) {
      console.error('Delete failed:', error)
    }
  }

  const handleLogout = () => {
    logout()
    localStorage.clear()
  }

  if (view === 'login') {
    return (
      <AnimatePresence mode="wait">
        <PasskeyLogin
          onLogin={handleLogin}
          onPasskeyLogin={handlePasskeyLogin}
          passkeySupported={passkeySupported}
        />
      </AnimatePresence>
    )
  }

  return (
    <div className="min-h-screen bg-surface-50 dark:bg-surface-950 transition-colors duration-300">
      {/* Header */}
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
              }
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
        {/* Main Action Buttons - Bento Grid Style */}
        <section className="mb-8" aria-label="Acciones principales">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
            {/* Camera Button */}
            <motion.button
              onClick={() => { startCamera(); setView('camera') }}
              disabled={loading}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="group relative h-40 sm:h-48 rounded-2xl overflow-hidden bg-gradient-to-br from-eccsa-500 to-eccsa-700 text-white font-semibold text-lg flex flex-col items-center justify-center p-6 shadow-lg hover:shadow-xl transition-all duration-300 border border-eccsa-500/20"
              style={{ boxShadow: '0 10px 40px -10px rgba(14, 165, 233, 0.4)' }}
            >
              <Sparkles className="w-10 h-10 mb-2 opacity-90 animate-float" />
              <span className="text-xl font-semibold">Tomar foto</span>
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Cámara trasera</span>
                <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Efectos WebGL</span>
              </div>
            </motion.button>

            {/* Gallery Button */}
            <motion.button
              onClick={() => { setView('gallery'); loadTodayPhotos() }}
              disabled={loading}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="group relative h-40 sm:h-48 rounded-2xl overflow-hidden bg-gradient-to-br from-purple-500 to-purple-700 text-white font-semibold text-lg flex flex-col items-center justify-center p-6 shadow-lg hover:shadow-xl transition-all duration-300 border border-purple-500/20"
              style={{ boxShadow: '0 10px 40px -10px rgba(168, 85, 247, 0.4)' }}
            >
              <Sparkles className="w-10 h-10 mb-2 opacity-90 animate-float" style={{ animationDelay: '0.2s' }} />
              <span className="text-xl font-semibold">Galería (hoy)</span>
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Fotos de hoy</span>
                <span className="px-2 py-1 text-xs bg-white/20 backdrop-blur rounded-full">Animaciones</span>
              </div>
            </motion.button>
          </div>
        </section>

        {/* Camera View */}
        <AnimatePresence mode="wait">
          {cameraActive && (
            <CameraView
              videoRef={videoRef}
              canvasRef={canvasRef}
              stream={stream}
              facingMode={facingMode}
              onCapture={handlePhotoUpload}
              onClose={stopCamera}
              onSwitchCamera={() => setFacingMode(facingMode === 'environment' ? 'user' : 'environment')}
              showEffects={showEffects}
              onToggleEffects={setShowEffects}
            />
          )}
        </AnimatePresence>

        {/* Gallery View */}
        <AnimatePresence mode="wait">
          {view === 'gallery' && (
            <Gallery
              photos={photos}
              onDelete={handlePhotoDelete}
              loading={loading}
              onRefresh={loadTodayPhotos}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Floating Action Button for Camera */}
      <motion.button
        onClick={() => { startCamera(); setView('camera') }}
        disabled={loading || cameraActive}
        className="fixed bottom-6 right-6 z-50"
        whileHover={{ scale: 1.1, rotate: 3 }}
        whileTap={{ scale: 0.9 }}
        className="btn-primary rounded-full p-4 shadow-xl shadow-eccsa-500/30"
        style={{ boxShadow: '0 10px 40px -10px rgba(14, 165, 233, 0.5)' }}
        aria-label="Tomar foto"
      >
        <motion.svg
          animate={{ rotate: [0, 10, -10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="w-7 h-7"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          strokeWidth={2.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.2A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.2A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </motion.svg>
      </motion.button>
    </div>
  )
}

// Helper function
function loadTodayPhotos() {
  // This would be called from the store
}

export default App