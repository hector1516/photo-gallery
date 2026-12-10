'use client'

import { useRef, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, RotateCcw, Camera, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react'
import { ShaderCanvas } from './Effects/ShaderCanvas'

interface CameraViewProps {
  videoRef: React.RefObject<HTMLVideoElement>
  canvasRef: React.RefObject<HTMLCanvasElement>
  stream: MediaStream | null
  facingMode: 'environment' | 'user'
  onCapture: () => Promise<void>
  onClose: () => void
  onSwitchCamera: () => void
  showEffects: boolean
  onToggleEffects: () => void
}

export function CameraView({
  videoRef,
  canvasRef,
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

  const filters = [
    { name: 'Normal', shader: 'normal' },
    { name: 'Vintage', shader: 'vintage' },
    { name: 'B&W', shader: 'bw' },
    { name: 'Glitch', shader: 'glitch' },
    { name: 'Thermal', shader: 'thermal' },
    { name: 'Cyberpunk', shader: 'cyberpunk' },
  ]

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream
      videoRef.current.play().catch(console.error)
    }
    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks()
        tracks.forEach(track => track.stop())
      }
    }
  }, [stream])

  const handleCapture = async () => {
    setCountdown(3)
    const countdownInterval = setInterval(() => {
      setCountdown(c => c - 1)
    }, 1000)

    setTimeout(async () => {
      clearInterval(countdownInterval)
      setCountdown(0)
      setFlash(true)
      setTimeout(() => setFlash(false), 100)
      await capturePhoto()
    }, 3000)
  }

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return

    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    if (!ctx) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    // Apply current filter if using ShaderCanvas
    if (showEffects && filters[filterIndex].shader !== 'normal') {
      // The ShaderCanvas will handle the filter
      // We just need to draw the video frame
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    // Convert to blob and upload
    canvas.toBlob(async (blob) => {
      if (!blob) return

      const formData = new FormData()
      formData.append('file', blob!, 'photo.jpg')
      const token = localStorage.getItem('photo-gallery-token')
      formData.append('token', localStorage.getItem('photo-gallery-token') || '')

      try {
        const response = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        })

        if (response.ok) {
          // Success - could trigger a toast notification here
          console.log('Photo uploaded successfully')
        }
      } catch (error) {
        console.error('Upload failed:', error)
      }
    }, 'image/jpeg', 0.85)
  }

  const switchCamera = () => {
    // Switch between front/back camera
    const newMode = facingMode === 'environment' ? 'user' : 'environment'
    // This would need to restart the stream with new facingMode
    console.log('Switch camera to:', newMode)
  }

  const nextFilter = () => {
    setFilterIndex(i => (i + 1) % filters.length)
  }

  const prevFilter = () => {
    setFilterIndex(i => (i - 1 + filters.length) % filters.length)
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 bg-black"
      role="dialog"
      aria-modal="true"
    >
      {/* Flash overlay */}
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

      {/* Camera preview with effects */}
      <div className="relative w-full h-full flex items-center justify-center">
        {/* Shader canvas for WebGL effects */}
        {showEffects && (
          <ShaderCanvas
            videoRef={videoRef}
            shader={filters[filterIndex].shader}
            className="absolute inset-0 w-full h-full"
          />
        )}

        {/* Video preview */}
        <video
          ref={videoRef}
          className={`w-full h-full object-cover ${showEffects ? 'opacity-0' : ''}`}
          autoPlay
          playsInline
          muted
        />

        {/* Canvas for capture */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
        />
      </div>

      {/* Flash overlay */}
      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.05 }}
            className="fixed inset-0 bg-white z-40 pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* Top bar */}
      <div className="absolute top-4 left-4 right-4 z-20 flex justify-between items-start p-4">
        <motion.button
          onClick={onClose}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className="glass-strong rounded-full p-3"
          aria-label="Cerrar cámara"
        >
          <X className="w-6 h-6 text-white" />
        </motion.button>

        <div className="flex-1" />

        <div className="flex items-center gap-2">
          <motion.button
            onClick={onSwitchCamera}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className="glass-strong rounded-full p-3"
            aria-label="Cambiar cámara"
          >
            <RotateCcw className="w-6 h-6 text-white" />
          </motion.button>

          <motion.button
            onClick={onToggleEffects}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className={`glass-strong rounded-full p-3 ${showEffects ? 'bg-eccsa-500/30' : ''}`}
            aria-label={showEffects ? 'Desactivar efectos' : 'Activar efectos'}
          >
            <Sparkles className="w-6 h-6 text-white" />
          </motion.button>
        </div>
      </div>

      {/* Filter carousel */}
      {showEffects && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="absolute bottom-32 left-1/2 -translate-x-1/2 z-20"
        >
          <div className="flex gap-2 p-2 glass-strong rounded-2xl px-4 py-2 shadow-2xl">
            {filters.map((filter, index) => (
              <motion.button
                key={filter.name}
                onClick={() => setFilterIndex(index)}
                whileHover={{ scale: 1.15 }}
                whileTap={{ scale: 0.9 }}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                  filterIndex === index
                    ? 'bg-eccsa-500 text-white shadow-lg shadow-eccsa-500/40'
                    : 'text-white/90 hover:bg-white/10'
                }`}
                style={{
                  backgroundImage: `linear-gradient(135deg, ${index === filterIndex ? '#0ea5e9' : 'transparent'}, ${index === filterIndex ? '#0284c7' : 'transparent'})`
                }}
              >
                {filter.name}
              </motion.button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Bottom capture button */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4">
        <motion.button
          onClick={prevFilter}
          disabled={!showEffects}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="glass-strong rounded-full p-4"
          disabled={!showEffects}
          aria-label="Filtro anterior"
        >
          <ChevronLeft className="w-7 h-7 text-white" />
        </motion.button>

        <motion.button
          onClick={handleCapture}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white/90 backdrop-blur-xl border-4 border-white/30 flex items-center justify-center shadow-2xl shadow-black/20"
          aria-label="Capturar foto"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-eccsa-500 to-eccsa-700 animate-pulse-soft" />
          <div className="absolute inset-0 rounded-full border-2 border-white/30 animate-ping" />
        </motion.button>

        <motion.button
          onClick={nextFilter}
          disabled={!showEffects}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="glass-strong rounded-full p-4"
          disabled={!showEffects}
          aria-label="Siguiente filtro"
        >
          <ChevronRight className="w-7 h-7 text-white" />
        </motion.button>
      </div>

      {/* Filter indicator */}
      {showEffects && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-28 left-1/2 -translate-x-1/2 z-20 glass-strong px-4 py-2 rounded-xl text-center text-sm"
        >
          Filtro: <span className="font-medium text-eccsa-500 capitalize">{filters[filterIndex].name}</span>
          <kbd className="ml-2 px-2 py-0.5 bg-white/10 rounded">← →</kbd> para cambiar
        </motion.div>
      )}

      {/* Countdown overlay */}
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
              className="text-9xl font-bold text-white/90 font-mono drop-shadow-[0_0_20px_rgba(0,0,0,0.5)]"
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