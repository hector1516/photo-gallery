'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

interface GlitchTransitionProps {
  children: React.ReactNode
  trigger: boolean
  duration?: number
  intensity?: 'low' | 'medium' | 'high'
  onComplete?: () => void
}

export function GlitchTransition({
  children,
  trigger,
  duration = 800,
  intensity = 'medium',
  onComplete,
}: GlitchTransitionProps) {
  const [glitching, setGlitching] = useState(false)
  const [glitchKey, setGlitchKey] = useState(0)
  const timeoutRef = useRef<NodeJS.Timeout>()

  useEffect(() => {
    if (trigger) {
      setGlitching(true)
      setGlitchKey((k) => k + 1)

      const glitchDuration = intensity === 'low' ? 400 : intensity === 'high' ? 1200 : duration

      timeoutRef.current = setTimeout(() => {
        setGlitching(false)
        if (onComplete) onComplete()
      }, glitchDuration)
    }

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [trigger, duration, intensity])

  if (!glitching) {
    return <>{children}</>
  }

  const glitchIntensity = {
    low: { slices: 3, offset: 8, opacity: 0.15 },
    medium: { slices: 6, offset: 15, opacity: 0.25 },
    high: { slices: 10, offset: 25, opacity: 0.4 },
  }[intensity]

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {children}

      <AnimatePresence>
        <motion.div
          key={glitchKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.1 }}
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 9999,
            overflow: 'hidden',
          }}
        >
          {Array.from({ length: glitchIntensity.slices }).map((_, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
              animate={{
                opacity: [0, glitchIntensity.opacity, 0],
                clipPath: [
                  `inset(${Math.random() * 80}% ${Math.random() * 50}% ${Math.random() * 80}% ${Math.random() * 50}%)`,
                  `inset(${Math.random() * 80}% ${Math.random() * 50}% ${Math.random() * 80}% ${Math.random() * 50}%)`,
                  `inset(${Math.random() * 80}% ${Math.random() * 50}% ${Math.random() * 80}% ${Math.random() * 50}%)`,
                ],
                transform: [
                  'translateX(0)',
                  `translateX(${Math.random() * 30 - 15}px)`,
                  `translateX(${Math.random() * -30 + 15}px)`,
                  'translateX(0)',
                ],
              }}
              transition={{
                duration: 0.05,
                repeat: 10,
                repeatType: 'reverse',
                ease: 'linear',
              }}
              style={{
                position: 'absolute',
                top: `${(100 / glitchIntensity.slices) * i}%`,
                height: `${100 / glitchIntensity.slices}%`,
                left: 0,
                right: 0,
                background: 'inherit',
                backgroundSize: 'cover',
                backgroundPosition: `center ${(100 / glitchIntensity.slices) * i}%`,
                filter: i % 2 === 0 ? 'hue-rotate(90deg) saturate(2)' : 'hue-rotate(-90deg) saturate(2)',
                opacity: glitchIntensity.opacity,
              }}
            />
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

import { AnimatePresence, motion } from 'framer-motion'