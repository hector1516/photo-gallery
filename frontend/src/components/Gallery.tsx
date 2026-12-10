'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trash2, RefreshCw, Download, Share2, Camera, X } from 'lucide-react'
import { PhotoCard } from './PhotoCard'

interface GalleryProps {
  photos: any[]
  onDelete: (photoId: number) => Promise<void>
  loading: boolean
  onRefresh: () => Promise<void>
  onBack?: () => void
  onCamera?: () => void
}

export function Gallery({ photos, onDelete, loading, onRefresh, onBack, onCamera }: GalleryProps) {
  const [expandedPhoto, setExpandedPhoto] = useState<any>(null)

  const handleDownload = async (photo: any) => {
    try {
      const response = await fetch(photo.url)
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `photo-${photo.id}.jpg`
      a.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Download failed:', error)
    }
  }

  const handleShare = async (photo: any) => {
    if (navigator.share) {
      try {
        const response = await fetch(photo.url)
        const blob = await response.blob()
        const file = new File([blob], `photo-${photo.id}.jpg`, { type: photo.mime_type })
        await navigator.share({
          title: 'Foto de Galería ECCSA',
          text: `Foto del ${formatDate(photo.fecha)}`,
          files: [file],
        })
      } catch (error) {
        console.error('Share failed:', error)
      }
    }
  }

  const handleRefresh = async () => {
    await onRefresh()
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl text-ink-900">Galería de hoy</h1>
            <p className="text-ink-500 mt-1">
              {formatDate(new Date().toISOString().split('T')[0])}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="btn-ghost"
              aria-label="Actualizar galería"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {onCamera && (
              <button
                onClick={onCamera}
                className="btn-primary"
              >
                <Camera className="w-4 h-4" />
                Tomar foto
              </button>
            )}

            {onBack && (
              <button
                onClick={onBack}
                className="btn-ghost"
                aria-label="Volver"
              >
                <X className="w-4 h-4" />
                Volver
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Gallery */}
      {loading && photos.length === 0 ? (
        <div className="py-20 text-center text-ink-500">Cargando fotos…</div>
      ) : photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
          <img
            src="/brand/camara-retro.png"
            alt=""
            className="h-16 w-auto mb-4"
          />
          <h3 className="font-display text-xl text-ink-900 mb-2">Aún no hay fotos hoy</h3>
          <p className="text-ink-500 mb-6 max-w-xs">
            Sé el primero: toma una foto y el equipo la verá aquí.
          </p>
          <button
            onClick={onCamera}
            disabled={!onCamera}
            className="btn-primary"
          >
            Tomar foto
          </button>
        </div>
      ) : (
        <div className="masonry-grid" role="list" aria-label="Galería de fotos">
          {photos.map((photo, index) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              index={index}
              onClick={() => setExpandedPhoto(photo)}
              onDelete={() => onDelete(photo.id)}
              onDownload={() => handleDownload(photo)}
              onShare={() => handleShare(photo)}
              viewMode="masonry"
            />
          ))}
        </div>
      )}

      {/* Expanded Photo Modal */}
      <AnimatePresence>
        {expandedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
            onClick={() => setExpandedPhoto(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Vista ampliada de foto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl max-h-[90vh] w-full"
            >
              <button
                onClick={() => setExpandedPhoto(null)}
                className="absolute -top-10 right-0 z-10 p-2 text-white hover:bg-white/10 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative max-h-[80vh] rounded-2xl overflow-hidden bg-black">
                <img
                  src={expandedPhoto.url}
                  alt={`Foto del ${formatDate(expandedPhoto.fecha)}`}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between mt-4 px-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownload(expandedPhoto)}
                    className="p-2 text-white hover:bg-white/10 rounded-lg"
                    aria-label="Descargar"
                  >
                    <Download className="w-5 h-5" />
                  </button>

                  <button
                    onClick={() => handleShare(expandedPhoto)}
                    className="p-2 text-white hover:bg-white/10 rounded-lg"
                    aria-label="Compartir"
                  >
                    <Share2 className="w-5 h-5" />
                  </button>
                </div>

                <button
                  onClick={() => onDelete(expandedPhoto.id).then(() => setExpandedPhoto(null))}
                  className="p-2 text-rojo-400 hover:bg-white/10 rounded-lg"
                  aria-label="Eliminar"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 text-center text-white/70 text-sm">
                <p className="font-medium">{formatDate(expandedPhoto.fecha)}</p>
                <p className="text-xs mt-1">
                  {expandedPhoto.tamaño ? formatSize(expandedPhoto.tamaño) : ''}
                  {expandedPhoto.mime_type && ` · ${expandedPhoto.mime_type}`}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default Gallery