'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trash2, Download, Share2 } from 'lucide-react'
import { formatDate, formatSize } from '../utils/format'
import { itemVariants } from '../utils/motion'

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
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)

  return (
    <motion.article
      variants={itemVariants}
      className="relative group cursor-pointer rounded-card overflow-hidden bg-white border border-ink-200 hover:shadow-md transition-shadow"
      onClick={onClick}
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
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream">
        {!loaded && !error && (
          <div className="absolute inset-0 bg-cream" />
        )}
        <AnimatePresence mode="wait">
          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-cream">
              <div className="text-center p-4">
                <svg className="w-12 h-12 mx-auto text-ink-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-sm text-ink-500">No se pudo cargar</p>
              </div>
            </div>
          )}
          {!error && (
            <img
              src={photo.url}
              alt={`Foto del ${new Date(photo.fecha).toLocaleDateString('es-ES')}`}
              loading="lazy"
              onLoad={() => setLoaded(true)}
              onError={() => { setError(true); setLoaded(true) }}
              className={`w-full h-full object-cover transition-opacity duration-500 ${
                loaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}
        </AnimatePresence>

        {/* Date badge top-left */}
        <div className="absolute top-2 left-2 bg-ink-900/70 text-white text-xs rounded-control px-2 py-1">
          {formatDate(photo.fecha)}
        </div>

        {/* Size badge on hover bottom-left */}
        {photo.tamaño ? (
          <div className="absolute bottom-2 left-2 bg-ink-900/70 text-white text-xs rounded-control px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {formatSize(photo.tamaño)}
          </div>
        ) : null}

        {/* Action buttons on hover */}
        <div className="absolute top-2 right-2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => { e.stopPropagation(); onDownload() }}
            className="rounded-control p-1.5 bg-ink-900/70 text-white hover:bg-ink-900/90 transition-colors"
            aria-label="Descargar"
            title="Descargar"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            onClick={(e) => { e.stopPropagation(); onShare() }}
            className="rounded-control p-1.5 bg-ink-900/70 text-white hover:bg-ink-900/90 transition-colors"
            aria-label="Compartir"
            title="Compartir"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            onClick={(e) => { e.stopPropagation(); onDelete() }}
            className="rounded-control p-1.5 bg-rojo-600 text-white hover:bg-rojo-600/90 transition-colors"
            aria-label="Eliminar"
            title="Eliminar"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.article>
  )
}

export default PhotoCard