import { useState, useRef, useCallback, useEffect } from 'react'

function cameraErrorMessage(error: any): string {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'No diste permiso para usar la cámara. Actívalo en el candado de la barra de direcciones y vuelve a intentar.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No se encontró ninguna cámara en este equipo.'
    case 'NotReadableError':
      return 'Otra aplicación está usando la cámara. Ciérrala e intenta de nuevo.'
    default:
      return error?.message || 'No se pudo abrir la cámara.'
  }
}

export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stopTracks = useCallback((target: MediaStream | null) => {
    target?.getTracks().forEach((track) => track.stop())
  }, [])

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = 'environment'): Promise<boolean> => {
      setStarting(true)
      setError(null)
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Este navegador no deja usar la cámara. Prueba con Chrome, Safari o Edge.')
        }

        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: mode,
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        })

        // Libera la camara anterior antes de abrir la nueva
        stopTracks(streamRef.current)
        streamRef.current = mediaStream
        setStream(mediaStream)
        setFacingMode(mode)
        setCameraActive(true)
        return true
      } catch (err: any) {
        setError(cameraErrorMessage(err))
        setCameraActive(false)
        return false
      } finally {
        setStarting(false)
      }
    },
    [stopTracks]
  )

  const stopCamera = useCallback(() => {
    stopTracks(streamRef.current)
    streamRef.current = null
    setStream(null)
    setCameraActive(false)
  }, [stopTracks])

  const switchCamera = useCallback(async (): Promise<boolean> => {
    const newMode = facingMode === 'environment' ? 'user' : 'environment'
    return startCamera(newMode)
  }, [facingMode, startCamera])

  const capturePhoto = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current
    if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) {
      throw new Error('La cámara todavía no está lista')
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('No se pudo preparar la captura')

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('No se pudo guardar la foto'))
        },
        'image/jpeg',
        0.85
      )
    })
  }, [])

  // Al desmontar, suelta la camara
  useEffect(() => {
    return () => {
      stopTracks(streamRef.current)
      streamRef.current = null
    }
  }, [stopTracks])

  return {
    stream,
    cameraActive,
    facingMode,
    error,
    starting,
    videoRef,
    startCamera,
    stopCamera,
    switchCamera,
    capturePhoto,
    setFacingMode,
  }
}
