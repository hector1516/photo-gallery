'use client'

import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, RotateCcw, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react'
import { ShaderCanvas } from './Effects/ShaderCanvas'

interface CameraViewProps {
  videoRef: RefObject<HTMLVideoElement>
  stream: MediaStream | null
  facingMode: 'environment' | 'user'
  onCapture: () => Promise<void>
  onClose: () => void
  onSwitchCamera: () => void
  showEffects: boolean
  onToggleEffects: () => void
}

const filters = [
  { name: 'Normal', shader: 'normal' },
  { name: 'Vintage', shader: 'vintage' },
  { name: 'B&W', shader: 'bw' },
  { name: 'Glitch', shader: 'glitch' },
  { name: 'Thermal', shader: 'thermal' },
  { name: 'Cyberpunk', shader: 'cyberpunk' },
]

export function CameraView({
  videoRef,
  stream,
  facingMode,
  onCapture,
  onClose,
  onSwitchCamera,
  showEffects,
  onToggleEffects,
}: CameraViewProps) {
  const [flash, setFlash] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [filterIndex, setFilterIndex] = useState(0)
  const [capturing, setCapturing] = useState(false)
  const [shaderError, setShaderError] = useState<string | null>(null)

  useEffect(() => {
    if (!videoRef.current) return
    if (stream) {
      videoRef.current.srcObject = stream
      videoRef.current.play().catch(console.error)
    }
  }, [stream, videoRef])

  useEffect(() => {
    if (!shaderError) return
    const t = setTimeout(() => setShaderError(null), 3000)
    return () => clearTimeout(t)
  }, [shaderError])

  const handleCapture = async () => {
    if (capturing) return
    setCapturing(true)

    for (let remaining = 3; remaining > 0; remaining -= 1) {
      setCountdown(remaining)
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    setCountdown(0)

    setFlash(true)
    setTimeout(() => setFlash(false), 120)

    try {
      await onCapture()
    } finally {
      setCapturing(false)
    }
  }

  const handleShaderError = (message: string) => {
    setShaderError(message)
    onToggleEffects()
  }

  const nextFilter = () => setFilterIndex((i) => (i + 1) % filters.length)
  const prevFilter = () => setFilterIndex((i) => (i - 1 + filters.length) % filters.length)

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 bg-black"
      role="dialog"
      aria-modal="true"
    >
      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.05 }}
            className="fixed inset-0 bg-white z-50 pointer-events-none"
          />
        )}
      </AnimatePresence>

      <div className="relative w-full h-full flex items-center justify-center">
        {showEffects && (
          <ShaderCanvas
            videoRef={videoRef}
            shader={filters[filterIndex].shader}
            className="absolute inset-0 w-full h-full"
            onReady={() => {}}
            onError={handleShaderError}
          />
        )}

        <video
          ref={videoRef}
          className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
          autoPlay
          playsInline
          muted
        />
      </div>

      <AnimatePresence>
        {shaderError && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute top-4 right-4 z-30 bg-paper-100 text-ink-900 text-sm px-3 py-2 rounded-lg shadow-lg"
          >
            {shaderError}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute top-0 left-0 right-0 z-20 flex justify-between items-center p-4 bg-ink-900/80">
        <motion.button
          onClick={onClose}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className="rounded-full bg-ink-900/60 text-white p-3 hover:bg-ink-900/80 transition-colors"
          aria-label="Cerrar cámara"
        >
          <X className="w-6 h-6" />
        </motion.button>

        <div className="flex items-center gap-2">
          <motion.button
            onClick={onSwitchCamera}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className="rounded-full bg-ink-900/60 text-white p-3 hover:bg-ink-900/80 transition-colors"
            aria-label="Cambiar cámara"
          >
            <RotateCcw className="w-6 h-6" />
          </motion.button>

          <motion.button
            onClick={onToggleEffects}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className="rounded-full bg-ink-900/60 text-white p-3 hover:bg-ink-900/80 transition-colors"
            aria-label={showEffects ? 'Desactivar efectos' : 'Activar efectos'}
          >
            <Sparkles className="w-6 h-6" />
          </motion.button>
        </div>
      </div>

      {showEffects && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="absolute bottom-32 left-1/2 -translate-x-1/2 z-20"
        >
          <div className="flex gap-2 bg-ink-900/80 rounded-2xl px-4 py-2 shadow-2xl">
            {filters.map((filter, index) => (
              <motion.button
                key={filter.name}
                onClick={() => setFilterIndex(index)}
                whileHover={{ scale: 1.15 }}
                whileTap={{ scale: 0.9 }}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                  filterIndex === index
                    ? 'bg-teal-700 text-white'
                    : 'text-ink-100 hover:bg-white/10'
                }`}
              >
                {filter.name}
              </motion.button>
            ))}
          </div>
        </motion.div>
      )}

      <div className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center gap-4 p-4 bg-ink-900/80">
        {showEffects && (
          <motion.button
            onClick={prevFilter}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="rounded-full bg-ink-900/60 text-white p-4 hover:bg-ink-900/80 transition-colors"
            aria-label="Filtro anterior"
          >
            <ChevronLeft className="w-7 h-7" />
          </motion.button>
        )}

        <motion.button
          onClick={handleCapture}
          disabled={capturing}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-white/40 flex items-center justify-center disabled:opacity-60"
          aria-label="Capturar foto"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-rojo-500" />
        </motion.button>

        {showEffects && (
          <motion.button
            onClick={nextFilter}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="rounded-full bg-ink-900/60 text-white p-4 hover:bg-ink-900/80 transition-colors"
            aria-label="Siguiente filtro"
          >
            <ChevronRight className="w-7 h-7" />
          </motion.button>
        )}
      </div>

      <AnimatePresence>
        {countdown > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.5 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 flex items-center justify-center z-50"
          >
            <motion.span
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 2, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="text-9xl font-bold text-white font-mono drop-shadow-[0_0_20px_rgba(0,0,0,0.5)]"
            >
              {countdown}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default CameraView
