'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  life: number
  maxLife: number
}

interface ParticleBurstProps {
  x: number
  y: number
  count?: number
  colors?: string[]
  onComplete?: () => void
}

const defaultColors = [
  '#0ea5e9', // eccsa-500
  '#0284c7', // eccsa-600
  '#0369a1', // eccsa-700
  '#f0f9ff', // eccsa-50
  '#ffffff',
]

export function ParticleBurst({ x, y, count = 30, colors, onComplete }: ParticleBurstProps) {
  const [particles, setParticles] = useState<Particle[]>([])
  const animationRef = useRef<number>()
  const containerRef = useRef<HTMLDivElement>(null)

  const particleColors = colors || defaultColors

  useEffect(() => {
    // Create initial particles
    const newParticles: Particle[] = Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2
      const speed = 2 + Math.random() * 6
      const size = 3 + Math.random() * 5
      const color = particleColors[Math.floor(Math.random() * particleColors.length)]
      const life = 60 + Math.random() * 60

      return {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2, // Slight upward bias
        size,
        color,
        life,
        maxLife: life,
      }
    })

    setParticles(newParticles)

    // Animation loop
    let frame = 0
    const animate = () => {
      setParticles((prev) => {
        const updated = prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            vy: p.vy + 0.15, // Gravity
            life: p.life - 1,
            vx: p.vx * 0.99, // Air resistance
          }))
          .filter((p) => p.life > 0)

        if (updated.length === 0) {
          if (onComplete) onComplete()
          return []
        }

        frame++
        return updated
      })

      if (particles.length > 0) {
        animationRef.current = requestAnimationFrame(animate)
      }
    }

    const animateLoop = () => {
      setParticles((prev) => {
        const updated = prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            vy: p.vy + 0.15,
            life: p.life - 1,
            vx: p.vx * 0.99,
          }))
          .filter((p) => p.life > 0)

        if (updated.length === 0) {
          if (onComplete) onComplete()
          return []
        }
        return updated
      })

      if (particles.length > 0) {
        animationRef.current = requestAnimationFrame(animateLoop)
      }
    }

    animationRef.current = requestAnimationFrame(animateLoop)

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [x, y, count, onComplete])

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none z-50"
      style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 9999 }}
    >
      {particles.map((particle, index) => (
        <motion.div
          key={index}
          style={{
            position: 'absolute',
            left: particle.x,
            top: particle.y,
            width: particle.size,
            height: particle.size,
            borderRadius: '50%',
            backgroundColor: particle.color,
            opacity: particle.life / particle.maxLife,
            transform: `translate(-50%, -50%)`,
            pointerEvents: 'none',
          }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ duration: 0.1 }}
        />
      ))}
    </div>
  )
}

export default ParticleBurst