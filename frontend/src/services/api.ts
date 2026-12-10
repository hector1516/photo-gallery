const API_BASE = ''

interface Photo {
  id: number
  fecha: string
  url: string
  tamaño: number
  mime_type: string
  created_at: string
}

interface LoginResponse {
  token: string
  user: { id: number; nombre: string; email: string }
  expiresAt: number
}

interface UploadResponse {
  id: number
  url: string
  fecha: string
}

class ApiClient {
  private token: string | null = null

  setToken(token: string) {
    this.token = token
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    }
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`
    }
    return headers
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Error de autenticación' }))
      throw new Error(error.detail || 'Credenciales incorrectas')
    }

    const data = await response.json()
    this.token = data.token
    return data
  }

  async passkeyOptions(): Promise<{ challenge: string; rpId: string; userId: string }> {
    const response = await fetch(`${API_BASE}/api/passkey/login/options`, {
      method: 'POST',
      headers: this.getHeaders(),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Error obteniendo challenge' }))
      throw new Error(error.detail || 'Error obteniendo challenge')
    }

    return response.json()
  }

  async passkeyVerify(credential: any): Promise<LoginResponse> {
    const response = await fetch(`${API_BASE}/api/passkey/login/verify`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ credential }),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Error verificando passkey' }))
      throw new Error(error.detail || 'Error verificando passkey')
    }

    const data = await response.json()
    return data
  }

  async getPhotos(fecha?: string): Promise<{ photos: any[]; total: number }> {
    const params = new URLSearchParams()
    if (fecha) params.append('fecha', fecha)

    const response = await fetch(`${API_BASE}/api/photos?${params.toString()}`, {
      headers: this.getHeaders(),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Error cargando fotos' }))
      throw new Error(error.detail || 'Error cargando fotos')
    }

    return response.json()
  }

  async uploadPhoto(file: Blob, token: string): Promise<UploadResponse> {
    const formData = new FormData()
    formData.append('file', file, 'photo.jpg')
    formData.append('token', token)

    const response = await fetch(`${API_BASE}/api/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Error subiendo foto' }))
      throw new Error(error.detail || 'Error subiendo foto')
    }

    return response.json()
  }

  async deletePhoto(photoId: number): Promise<{ deleted: number }> {
    const response = await fetch(`${API_BASE}/api/photos/${photoId}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Error eliminando foto' }))
      throw new Error(error.detail || 'Error eliminando foto')
    }

    return response.json()
  }

  async healthCheck(): Promise<{ status: string }> {
    const response = await fetch(`${API_BASE}/health`)
    if (!response.ok) throw new Error('Health check failed')
    return response.json()
  }
}

export const api = new ApiClient()
export type { Photo, LoginResponse, UploadResponse }