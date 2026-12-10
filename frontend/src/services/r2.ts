// R2 (Cloudflare) service for direct uploads
// Note: Direct uploads to R2 require presigned URLs from backend
// This is a placeholder for future direct upload implementation

export interface R2UploadResult {
  key: string
  url: string
  size: number
}

export interface PresignedUrlResponse {
  uploadUrl: string
  key: string
  fields?: Record<string, string>
}

export class R2Service {
  private baseUrl: string

  constructor(baseUrl: string = '') {
    this.baseUrl = baseUrl
  }

  async getPresignedUrl(key: string, contentType: string): Promise<PresignedUrlResponse> {
    const response = await fetch(`${this.baseUrl}/api/r2/presigned-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, contentType }),
    })

    if (!response.ok) {
      throw new Error('Error obteniendo URL prefirmada')
    }

    return response.json()
  }

  async uploadDirect(uploadUrl: string, file: Blob, fields?: Record<string, string>): Promise<void> {
    const formData = new FormData()

    if (fields) {
      Object.entries(fields).forEach(([key, value]) => {
        formData.append(key, value)
      })
    }

    formData.append('file', file)

    const response = await fetch(uploadUrl, {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      throw new Error('Error subiendo archivo directamente a R2')
    }
  }

  async uploadWithPresignedUrl(file: Blob, key: string, contentType: string): Promise<R2UploadResult> {
    const presigned = await this.getPresignedUrl(key, contentType)
    await this.uploadDirect(presigned.uploadUrl, file, presigned.fields)

    return {
      key,
      url: `${this.getBaseUrl()}/${key}`,
      size: file.size,
    }
  }

  private getBaseUrl(): string {
    // This would come from environment or config
    return 'https://84ec9dbdadf08ff9de06c52939172ba4.r2.cloudflarestorage.com/eccsa-photo-gallery'
  }
}

export const r2 = new R2Service()