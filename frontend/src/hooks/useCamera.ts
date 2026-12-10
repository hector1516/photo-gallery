import { useState, useRef, useCallback, useEffect } from 'react'

export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [error, setError] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const startCamera = useCallback(async (mode: 'environment' | 'user' = 'environment') => {
    try {
      setError(null)
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })

      setStream(mediaStream)
      setFacingMode(mode)
      setCameraActive(true)

      if (typeof window !== 'undefined' && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('camera-started', { detail: { facingMode: mode } }))
      }
    } catch (err: any) {
      setError(err.message || 'No se pudo acceder a la cámara')
      setCameraActive(false)
    }
  }, [])

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
      setStream(null)
      setCameraActive(false)
    }
  }, [stream])

  const switchCamera = useCallback(async () => {
    const newMode = facingMode === 'environment' ? 'user' : 'environment'
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
    }
    await startCamera(newMode)
  }, [facingMode, startCamera])

  const capturePhoto = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current
    const canvas = document.createElement('canvas')

    if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) {
      throw new Error('Video no listo para capturar')
    }

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('No se pudo obtener contexto del canvas')

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Error al crear blob'))
        },
        'image/jpeg',
        0.85
      )
    })
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop())
      }
    }
  }, [stream])

  return {
    stream,
    cameraActive,
    facingMode,
    error,
    videoRef,
    canvasRef: { current: document.createElement('canvas') } as React.RefObject<HTMLCanvasElement>,
    startCamera,
    stopCamera,
    switchCamera,
    capturePhoto,
    setFacingMode,
  }
}