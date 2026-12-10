'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trash2, Download, Maximize2, Share2, Heart, Info, ExternalLink } from 'lucide-react'
import { formatDate, formatSize } from '../../utils/format'
import { itemVariants } from '../Gallery'

interface PhotoCardProps {
  photo: {
    id: number
    fecha: string
    url: string
    tamaño: number
    mime_type: string
    created_at: string
  }
  index: number
  onClick: () => void
  onDelete: () => void
  onDownload: () => void
  onShare: () => void
  viewMode: 'grid' | 'masonry'
}

export function PhotoCard({
  photo,
  index,
  onClick,
  onDelete,
  onDownload,
  onShare,
  viewMode,
}: PhotoCardProps) {
  const [hovered, setHovered] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)

  return (
    <motion.article
      variants={itemVariants}
      className={`relative group cursor-pointer rounded-2xl overflow-hidden bg-white dark:bg-surface-800 shadow-sm border border-surface-200 dark:border-surface-700 ${viewMode === 'masonry' ? 'aspect-[4/3]' : 'aspect-square'}`}
      whileHover={{
        scale: 1.02,
        y: -4,
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.1)',
      }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      role="listitem"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
    >
      {/* Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-100 dark:bg-surface-800">
        {!loaded && (
          <div className="absolute inset-0 skeleton animate-pulse" />
        )}
        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute inset-0 flex items-center justify-center bg-surface-100 dark:bg-surface-800"
            >
              <div className="text-center p-4">
                <svg className="w-12 h-12 mx-auto text-surface-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" strokeWidth={1.5} />
                </svg>
                <p className="text-sm text-surface-500 dark:text-surface-500">No se pudo cargar</p>
              </div>
            </motion.div>
          )}
          {!error && (
            <img
              src={photo.url}
              alt={`Foto del ${new Date(photo.fecha).toLocaleDateString('es-ES')}`}
              loading="lazy"
              onLoad={() => setLoaded(true)}
              onError={() => { setError(true); setLoaded(true) }}
              className={`w-full h-full object-cover transition-all duration-500 ${
                loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
              }`}
            />
          )}
        </AnimatePresence>

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Info overlay - bottom */}
        <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white text-sm">
              <span className="font-medium">{formatDate(photo.fecha)}</span>
              <span className="px-2 py-0.5 bg-white/20 backdrop-blur rounded-full text-xs">
                {photo.tamaño ? formatSize(photo.tamaño) : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Action buttons on hover */}
        <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 translate-y-2 group-hover:translate-y-0 transition-all duration-300">
          <motion.button
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => { e.stopPropagation(); onDownload() }}
            className="glass-strong rounded-full p-2 text-white"
            aria-label="Descargar"
            title="Descargar"
          >
            <Download className="w-5 h-5" />
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => { e.stopPropagation(); onShare() }}
            className="glass-strong rounded-full p-2 text-white"
            aria-label="Compartir"
            title="Compartir"
          >
            <Share2 className="w-5 h-5" />
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.9 }}
            className="glass-strong rounded-full p-2 text-white"
            aria-label="Ver en grande"
            title="Ver en grande"
          >
            <Maximize2 className="w-5 h-5" />
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => { e.stopPropagation(); onDelete() }}
            className="glass-strong rounded-full p-2 text-red-400"
            aria-label="Eliminar"
            title="Eliminar"
          >
            <Trash2 className="w-5 h-5" />
          </motion.button>
        </div>

        {/* Heart/Like button */}
        <motion.button
          whileHover={{ scale: 1.2 }}
          whileTap={{ scale: 0.9 }}
          className="absolute bottom-3 left-3 glass-strong rounded-full p-2 text-white/80 hover:text-red-400 transition-colors"
          aria-label="Me gusta"
        >
          <Heart className="w-5 h-5" />
        </motion.button>

        {/* Date badge */}
        <div className="absolute top-3 left-3 glass-strong rounded-lg px-2 py-1 text-xs font-medium text-white/90">
          {formatDate(photo.fecha)}
        </div>
      </motion.article>
    )
  )
}

// Framer Motion variants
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

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString('es-ES', {
    day: '2-digit',
  export default PhotoCard