'use client'

import { useEffect, useRef, useState } from 'react'

interface ShaderCanvasProps {
  videoRef: React.RefObject<HTMLVideoElement>
  shader: string
  className?: string
}

const shaders: Record<string, { vertex: string; fragment: string }> = {
  normal: {
    vertex: `
      attribute vec2 a_position;
      varying vec2 v_texCoord;
      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 v_texCoord;
      uniform sampler2D u_texture;
      void main() {
        gl_FragColor = texture2D(u_texture, v_texCoord);
      }
    `,
  },
  vintage: {
    vertex: `
      attribute vec2 a_position;
      varying vec2 v_texCoord;
      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 v_texCoord;
      uniform sampler2D u_texture;
      uniform float u_time;

      void main() {
        vec4 color = texture2D(u_texture, v_texCoord);
        
        // Sepia tone
        float r = color.r * 0.393 + color.g * 0.769 + color.b * 0.189;
        float g = color.r * 0.349 + color.g * 0.686 + color.b * 0.168;
        float b = color.r * 0.272 + color.g * 0.534 + color.b * 0.131;
        
        // Vignette
        vec2 center = v_texCoord - 0.5;
        float vignette = 1.0 - length(center) * 1.2;
        vignette = smoothstep(0.0, 1.0, vignette);
        
        // Film grain
        float grain = fract(sin(dot(v_texCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 0.02;
        
        vec3 finalColor = vec3(r, g, b) * vignette + vec3(grain);
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  },
  bw: {
    vertex: `
      attribute vec2 a_position;
      varying vec2 v_texCoord;
      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 v_texCoord;
      uniform sampler2D u_texture;

      void main() {
        vec4 color = texture2D(u_texture, v_texCoord);
        float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
        
        // High contrast B&W
        float contrast = 1.2;
        float brightness = 0.05;
        float gray = (gray - 0.5) * contrast + 0.5 + brightness;
        gray = clamp(gray, 0.0, 1.0);
        
        // Film grain
        float grain = fract(sin(dot(v_texCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 0.03;
        
        gl_FragColor = vec4(vec3(gray) + grain, 1.0);
      }
    `,
  },
  glitch: {
    vertex: `
      attribute vec2 a_position;
      varying vec2 v_texCoord;
      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 v_texCoord;
      uniform sampler2D u_texture;
      uniform float u_time;

      float random(vec2 st) {
        return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec2 uv = v_texCoord;
        vec4 color = texture2D(u_texture, uv);
        
        // Random glitch offsets
        float glitch = step(0.98, sin(u_time * 10.0 + uv.x * 100.0));
        float glitch2 = step(0.95, sin(u_time * 15.0 + uv.y * 100.0));
        
        vec2 offset = vec2(glitch * 0.02, glitch2 * 0.01);
        vec2 uvGlitched = uv + offset;
        
        vec4 glitchColor = texture2D(u_texture, uvGlitched);
        
        // RGB shift
        float r = texture2D(u_texture, uv + vec2(0.005 * sin(u_time * 5.0), 0.0)).r;
        float g = texture2D(u_texture, uv + vec2(-0.003 * sin(u_time * 7.0), 0.0)).g;
        float b = texture2D(u_texture, uv + vec2(0.002 * sin(u_time * 3.0), 0.0)).b;
        
        vec3 finalColor = mix(color.rgb, vec3(r, g, b), glitch + glitch2 * 0.5);
        
        // Scanlines
        float scanline = sin(v_texCoord.y * 800.0 + u_time * 2.0) * 0.02;
        finalColor -= scanline;
        
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  },
  thermal: {
    vertex: `
      attribute vec2 a_position;
      varying vec2 v_texCoord;
      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 v_texCoord;
      uniform sampler2D u_texture;

      void main() {
        vec4 color = texture2D(u_texture, v_texCoord);
        float intensity = dot(color.rgb, vec3(0.299, 0.587, 0.114));
        
        // Thermal color mapping
        vec3 thermal;
        if (intensity < 0.2) thermal = vec3(0.0, 0.0, 0.5);           // Cold - Blue
        else if (intensity < 0.4) thermal = vec3(0.0, 0.5, 1.0);      // Cool - Cyan
        else if (intensity < 0.6) thermal = vec3(0.0, 1.0, 0.0);      // Warm - Green
        else if (intensity < 0.8) thermal = vec3(1.0, 1.0, 0.0);      // Hot - Yellow
        else thermal = vec3(1.0, 0.0, 0.0);                           // Hot - Red
        
        gl_FragColor = vec4(thermal, 1.0);
      }
    `,
  },
  cyberpunk: {
    vertex: `
      attribute vec2 a_position;
      varying vec2 v_texCoord;
      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 v_texCoord;
      uniform sampler2D u_texture;
      uniform float u_time;

      void main() {
        vec4 color = texture2D(u_texture, v_texCoord);
        
        // RGB channel separation with time-based animation
        float offset = sin(u_time * 3.0) * 0.008;
        
        float r = texture2D(u_texture, v_texCoord + vec2(offset, 0.0)).r;
        float g = texture2D(u_texture, v_texCoord).g;
        float b = texture2D(u_texture, v_texCoord - vec2(offset, 0.0)).b;
        
        // Neon glow effect
        float brightness = dot(vec3(0.299, 0.587, 0.114), vec3(r, g, b));
        vec3 glow = vec3(0.0, 1.0, 1.0) * smoothstep(0.7, 1.0, brightness) * 0.5;
        glow += vec3(1.0, 0.0, 1.0) * smoothstep(0.5, 0.7, brightness) * 0.3;
        
        // Scanlines
        float scanlines = sin(v_texCoord.y * 600.0) * 0.1;
        
        vec3 finalColor = vec3(r, g, b) + glow - scanlines;
        finalColor = clamp(finalColor, 0.0, 1.0);
        
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  },
}

interface ShaderCanvasProps {
  videoRef: React.RefObject<HTMLVideoElement>
  shader: string
  className?: string
}

export function ShaderCanvas({ videoRef, shader, className }: ShaderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<WebGLRenderingContext | null>(null)
  const programRef = useRef<WebGLProgram | null>(null)
  const [ready, setReady] = useState(false)
  const timeRef = useRef(0)
  const animationRef = useRef<number>()

  const shaderConfig = shaders[shader] || shaders.normal

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: false,
    })

    if (!gl) return

    glRef.current = gl

    // Compile shaders
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, shaders[shader]?.vertex || shaders.normal.vertex)
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, shaders[shader]?.fragment || shaders.normal.fragment)

    if (!vertexShader || !fragmentShader) return

    const program = gl.createProgram()
    if (!program) return

    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    gl.linkProgram(program)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Shader link error:', gl.getProgramInfoLog(program))
      return
    }

    programRef.current = program
    gl.useProgram(program)

    // Setup geometry
    const positions = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1,
    ])

    const positionBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW)

    const positionLocation = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(positionLocation)
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)

    // Create texture
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

    const textureLocation = gl.getUniformLocation(program, 'u_texture')
    const timeLocation = gl.getUniformLocation(program, 'u_time')

    setReady(true)

    // Animation loop
    const render = (time: number) => {
      if (!glRef.current || !programRef.current || !videoRef.current) return

      const gl = glRef.current
      const program = programRef.current
      const video = videoRef.current

      if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) {
        animationRef.current = requestAnimationFrame(render)
        return
      }

      // Update canvas size
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        gl.viewport(0, 0, canvas.width, canvas.height)
      }

      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)

      // Update video texture
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)

      gl.useProgram(program)
      gl.uniform1i(gl.getUniformLocation(program, 'u_texture'), 0)
      if (timeLocation) gl.uniform1f(timeLocation, time * 0.001)

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      timeRef.current = time
      animationRef.current = requestAnimationFrame(render)
    }

    animationRef.current = requestAnimationFrame(render)

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
      if (glRef.current && programRef.current) {
        glRef.current.deleteProgram(programRef.current)
      }
    }
  }, [shader])

  const compileShader = (gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      return null
    }
    return shader
  }

  if (!ready) {
    return (
      <canvas
        ref={canvasRef}
        className={className}
        style={{ width: '100%', height: '100%', display: 'block' }}
        aria-hidden="true"
      />
    )
  }

  return <canvas ref={canvasRef} className={className} style={{ width: '100%', height: '100%', display: 'block' }} />
}

export default ShaderCanvas