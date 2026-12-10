'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

interface RippleEffectProps {
  x: number
  y: number
  color?: string
  size?: number
  duration?: number
  onComplete?: () => void
}

export function RippleEffect({ x, y, color = '#0ea5e9', size = 100, duration = 600, onComplete }: RippleEffectProps) {
  const [visible, setVisible] = useState(true)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false)
      setTimeout(() => {
        if (onComplete) onComplete()
      }, 100)
    }, duration)

    return () => clearTimeout(timer)
  }, [duration, onComplete])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 2 }}
          transition={{ duration: 0.1 }}
          style={{
            position: 'fixed',
            left: x,
            top: y,
            width: size,
            height: size,
            marginLeft: -size / 2,
            marginTop: -size / 2,
            pointerEvents: 'none',
            zIndex: 9999,
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: [0.5, 0], scale: [0, 2.5] }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              border: `2px solid currentColor`,
              color: 'rgba(14, 165, 233, 0.6)',
            }}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            style={{
              position: 'absolute',
              inset: '20%',
              borderRadius: '50%',
              border: `2px solid currentColor`,
              color: 'rgba(14, 165, 233, 0.4)',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

import { AnimatePresence, motion } from 'framer-motion'