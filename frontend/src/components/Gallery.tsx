'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trash2, RefreshCw, Download, Maximize2, Info, Heart, Share2, Camera, X } from 'lucide-react'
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
  const [viewMode, setViewMode] = useState<'grid' | 'masonry'>('masonry')

  const handlePhotoClick = (photo: any) => {
    setExpandedPhoto(photo)
  }

  const handleCloseExpanded = () => {
    setExpandedPhoto(null)
  }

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

  const MasonryView = ({ photos, onClick, onDelete, onDownload, onShare }: { photos: any[]; onClick: (photo: any) => void; onDelete: (id: number) => Promise<void>; onDownload: (photo: any) => void; onShare: (photo: any) => void }) => (
    <motion.div
      key="masonry"
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={containerVariants}
      className="masonry-grid"
      role="list"
      aria-label="Galería de fotos en masonry"
    >
      {photos.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="col-span-full flex flex-col items-center justify-center py-20 px-4 text-center"
        >
          <div className="w-20 h-20 rounded-2xl bg-surface-100 dark:bg-surface-800 flex items-center justify-center mb-4">
            <Camera className="w-10 h-10 text-surface-400" />
          </div>
          <h3 className="text-xl font-semibold text-surface-900 dark:text-white mb-2">
            No hay fotos hoy
          </h3>
          <p className="text-surface-500 dark:text-surface-400 mb-6 max-w-xs text-center">
            Sé el primero en capturar un momento. ¡Toma tu primera foto!
          </p>
          <button
            onClick={() => {}}
            className="btn-primary px-6 py-3"
          >
            Tomar primera foto
          </button>
        </motion.div>
      ) : (
        photos.map((photo, index) => (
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
        ))
      )}
    </motion.div>
  )

  const GridView = ({ photos, onClick, onDelete, onDownload, onShare }: { photos: any[]; onClick: (photo: any) => void; onDelete: (id: number) => Promise<void>; onDownload: (photo: any) => void; onShare: (photo: any) => void }) => (
    <motion.div
      key="grid"
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={containerVariants}
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
      role="list"
      aria-label="Galería de fotos en grid"
    >
      {photos.length === 0 ? (
        <div className="col-span-full flex flex-col items-center justify-center py-20 px-4 text-center">
          <div className="w-20 h-20 rounded-2xl bg-surface-100 dark:bg-surface-800 flex items-center justify-center mb-4">
            <Camera className="w-10 h-10 text-surface-400" />
          </div>
          <h3 className="text-xl font-semibold text-surface-900 dark:text-white mb-2">
            No hay fotos hoy
          </h3>
          <p className="text-surface-500 dark:text-surface-400 mb-6 max-w-xs text-center">
            Sé el primero en capturar un momento. ¡Toma tu primera foto!
          </p>
          <button className="btn-primary px-6 py-3">
            Tomar primera foto
          </button>
        </div>
      ) : (
        photos.map((photo, index) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            index={index}
            onClick={() => setExpandedPhoto(photo)}
            onDelete={() => onDelete(photo.id)}
            onDownload={() => handleDownload(photo)}
            onShare={() => handleShare(photo)}
            viewMode="grid"
          />
        ))
      )}
    </motion.div>
  )

  return (
    <div className="w-full">
      {/* Header with controls */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="mb-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-surface-900 dark:text-white">
              Galería del día
            </h2>
            <p className="text-surface-500 dark:text-surface-400 mt-1">
              {formatDate(new Date().toISOString().split('T')[0])}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-surface-100 dark:bg-surface-800 rounded-xl px-4 py-2">
              <button
                onClick={onRefresh}
                disabled={loading}
                className="flex items-center gap-2 cursor-pointer hover:text-eccsa-500 transition-colors disabled:opacity-50"
                aria-label="Actualizar galería"
              >
                <RefreshCw className={`w-5 h-5 text-surface-500 ${loading ? 'animate-spin' : ''}`} />
                <span className="text-sm text-surface-600 dark:text-surface-400">Actualizar</span>
              </button>
            </div>

            <div className="flex items-center gap-2 bg-surface-100 dark:bg-surface-800 rounded-xl px-4 py-2">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  viewMode === 'grid'
                    ? 'bg-eccsa-500 text-white shadow-lg'
                    : 'text-surface-600 hover:bg-surface-200 dark:hover:bg-surface-700'
                }`}
              >
                Grid
              </button>
              <button
                onClick={() => setViewMode('masonry')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  viewMode === 'masonry'
                    ? 'bg-purple-500 text-white shadow-lg'
                    : 'text-surface-600 hover:bg-surface-200 dark:hover:bg-surface-700'
                }`}
              >
                Masonry
              </button>
            </div>

            {onCamera && (
              <button
                onClick={onCamera}
                className="flex items-center gap-2 bg-eccsa-500 text-white rounded-xl px-4 py-2 text-sm font-medium hover:bg-eccsa-600 transition-colors"
              >
                <Camera className="w-4 h-4" />
                Tomar foto
              </button>
            )}

            {onBack && (
              <button
                onClick={onBack}
                className="flex items-center gap-2 bg-surface-100 dark:bg-surface-800 rounded-xl px-4 py-2 text-sm font-medium text-surface-600 dark:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700 transition-colors"
              >
                <X className="w-4 h-4" />
                Cerrar
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Gallery Grid */}
      <AnimatePresence mode="popLayout">
        {viewMode === 'masonry' ? (
          <MasonryView
            photos={photos}
            onClick={handlePhotoClick}
            onDelete={onDelete}
            onDownload={handleDownload}
            onShare={handleShare}
          />
        ) : (
          <GridView
            photos={photos}
            onClick={handlePhotoClick}
            onDelete={onDelete}
            onDownload={handleDownload}
            onShare={handleShare}
          />
        )}
      </AnimatePresence>

      {/* Expanded Photo Modal */}
      <AnimatePresence>
        {expandedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
            onClick={handleCloseExpanded}
            role="dialog"
            aria-modal="true"
            aria-label="Vista ampliada de foto"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl max-h-[90vh] w-full"
            >
              <button
                onClick={handleCloseExpanded}
                className="absolute -top-12 right-0 z-10 glass-strong rounded-full p-2 text-white"
                aria-label="Cerrar"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="relative aspect-[4/3] max-h-[80vh] rounded-2xl overflow-hidden bg-black">
                <img
                  src={expandedPhoto.url}
                  alt={`Foto del ${formatDate(expandedPhoto.fecha)}`}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between mt-4 px-2">
                <div className="flex items-center gap-3">
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleDownload(expandedPhoto)}
                    className="glass-strong rounded-xl p-3 text-white"
                    aria-label="Descargar"
                  >
                    <Download className="w-5 h-5" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleShare(expandedPhoto)}
                    className="glass-strong rounded-xl p-3 text-white"
                    aria-label="Compartir"
                  >
                    <Share2 className="w-5 h-5" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    className="glass-strong rounded-xl p-3 text-white"
                    aria-label="Ver en pantalla completa"
                  >
                    <Maximize2 className="w-5 h-5" />
                  </motion.button>
                </div>

                <div className="flex items-center gap-2">
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    className="glass-strong rounded-xl p-3 text-red-400"
                    onClick={() => onDelete(expandedPhoto.id).then(handleCloseExpanded)}
                    aria-label="Eliminar"
                  >
                    <Trash2 className="w-5 h-5" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    className="glass-strong rounded-xl p-3 text-white"
                    aria-label="Info"
                  >
                    <Info className="w-5 h-5" />
                  </motion.button>
                </div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 text-center text-white/70 text-sm"
              >
                <p className="font-medium">{formatDate(expandedPhoto.fecha)}</p>
                <p className="text-xs mt-1">
                  {expandedPhoto.tamaño ? formatSize(expandedPhoto.tamaño) : ''}
                  {expandedPhoto.mime_type && ` · ${expandedPhoto.mime_type}`}
                </p>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.2 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, scale: 0.9, y: 20 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      damping: 20,
      stiffness: 300,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.9,
    y: -20,
    transition: { duration: 0.2 },
  },
}

export { containerVariants, itemVariants }
export default Gallery