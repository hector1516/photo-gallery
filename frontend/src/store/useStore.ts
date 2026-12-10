import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface Photo {
  id: number
  fecha: string
  url: string
  tamaño: number
  mime_type: string
  created_at: string
}

interface User {
  id: number
  nombre: string
  email: string
}

interface StoreState {
  // Auth
  token: string | null
  user: User | null
  setToken: (token: string) => void
  setUser: (user: User | null) => void
  logout: () => void

  // Photos
  photos: Photo[]
  setPhotos: (photos: any[]) => void
  addPhoto: (photo: any) => void
  removePhoto: (photoId: number) => void

  // Loading states
  loading: boolean
  setLoading: (loading: boolean) => void

  // Camera
  cameraActive: boolean
  setCameraActive: (active: boolean) => void

  // View
  view: 'login' | 'main' | 'camera' | 'gallery'
  setView: (view: 'login' | 'main' | 'camera' | 'gallery') => void
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      // Auth
      token: null,
      user: null,
      setToken: (token: string) => set({ token }),
      setUser: (user: User | null) => set({ user }),
      logout: () => set({ token: null, user: null }),

      // Photos
      photos: [],
      setPhotos: (photos: any[]) => set({ photos }),
      addPhoto: (photo: any) =>
        set((state) => ({ photos: [photo, ...state.photos] })),
      removePhoto: (photoId: number) =>
        set((state) => ({
          photos: state.photos.filter((p) => p.id !== photoId),
        })),

      // Loading
      loading: false,
      setLoading: (loading: boolean) => set({ loading }),

      // Camera
      cameraActive: false,
      setCameraActive: (active: boolean) => set({ cameraActive: active }),

      // View
      view: 'login',
      setView: (view: 'login' | 'main' | 'camera' | 'gallery') => set({ view }),
    }),
    {
      name: 'photo-gallery-store',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        view: state.view,
      }),
    }
  )
)

export type { Photo, User }