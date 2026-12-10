<script>
  import { onMount } from "svelte";
  let token = $state(localStorage.getItem("token") || "");
  let user = $state(null);
  let view = $state(token ? "main" : "login");
  let photos = $state([]);
  let loading = $state(false);
  let cameraActive = $state(false);
  let videoEl = $state(null);
  let canvasEl = $state(null);
  let stream = null;

  const API = "";

  async function login(email, password) {
    const res = await fetch(`${API}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.token) {
      token = data.token;
      user = data.user;
      localStorage.setItem("token", token);
      view = "main";
      await loadPhotos();
    } else {
      alert("Credenciales incorrectas");
    }
  }

  async function loadPhotos() {
    const today = new Date().toISOString().split("T")[0];
    const res = await fetch(`${API}/api/photos?fecha=${today}&token=${token}`);
    const data = await res.json();
    photos = data.photos || [];
  }

  async function startCamera() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      cameraActive = true;
      // Wait for DOM update
      setTimeout(() => {
        if (videoEl) videoEl.srcObject = stream;
      }, 100);
    } catch (e) {
      alert("No se pudo acceder a la cámara");
    }
  }

  async function captureAndUpload() {
    if (!videoEl || !canvasEl) return;
    const ctx = canvasEl.getContext("2d");
    canvasEl.width = videoEl.videoWidth;
    canvasEl.height = videoEl.videoHeight;
    ctx.drawImage(videoEl, 0, 0);

    canvasEl.toBlob(async (blob) => {
      const formData = new FormData();
      formData.append("file", blob, "photo.jpg");
      formData.append("token", token);

      loading = true;
      try {
        await fetch(`${API}/api/upload`, { method: "POST", body: formData });
        await loadPhotos();
      } catch (e) {
        alert("Error al subir foto");
      }
      loading = false;
      stopCamera();
    }, "image/jpeg", 0.8);
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    cameraActive = false;
  }

  function logout() {
    localStorage.removeItem("token");
    token = "";
    user = null;
    view = "login";
  }

  onMount(() => {
    if (token) loadPhotos();
  });
</script>

{#if view === "login"}
  <div class="login-screen">
    <h1>📸 Galería ECCSA</h1>
    <form
      onsubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        login(fd.get("email"), fd.get("password"));
      }}
    >
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Contraseña" required />
      <button type="submit">Ingresar</button>
    </form>
  </div>
{:else}
  <div class="main-screen">
    <header>
      <h1>📸 Galería ECCSA</h1>
      <button class="logout" onclick={logout}>Salir</button>
    </header>

    <div class="buttons">
      <button class="btn-camera" onclick={startCamera} disabled={loading}>
        📷 Tomar foto
      </button>
      <button class="btn-gallery" onclick={loadPhotos} disabled={loading}>
        🖼 Galería (hoy)
      </button>
    </div>

    {#if cameraActive}
      <div class="camera-view">
        <video bind:this={videoEl} autoplay playsinline></video>
        <canvas bind:this={canvasEl} style="display:none"></canvas>
        <button class="btn-capture" onclick={captureAndUpload} disabled={loading}>
          {loading ? "Subiendo..." : "Capturar y subir"}
        </button>
        <button class="btn-cancel" onclick={stopCamera}>Cancelar</button>
      </div>
    {/if}

    <div class="gallery">
      {#each photos as photo}
        <div class="photo-card">
          <img src={photo.url} alt="Foto" loading="lazy" />
        </div>
      {/each}
    </div>
  </div>
{/if}

<style>
  :global(*) { margin: 0; padding: 0; box-sizing: border-box; }
  :global(body) { font-family: system-ui, sans-serif; background: #f5f5f5; }
  .login-screen {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; min-height: 100vh; gap: 1rem; padding: 2rem;
  }
  .login-screen h1 { font-size: 1.5rem; }
  .login-screen input { padding: 0.75rem; width: 100%; max-width: 300px; border: 1px solid #ccc; border-radius: 8px; }
  .login-screen button { padding: 0.75rem 2rem; background: #007bff; color: white; border: none; border-radius: 8px; cursor: pointer; }
  .main-screen { padding: 1rem; }
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
  .buttons { display: flex; gap: 1rem; margin-bottom: 1rem; }
  .btn-camera, .btn-gallery { flex: 1; padding: 1rem; border: none; border-radius: 12px; font-size: 1rem; cursor: pointer; color: white; }
  .btn-camera { background: #28a745; }
  .btn-gallery { background: #007bff; }
  .camera-view { text-align: center; margin-bottom: 1rem; }
  .camera-view video { width: 100%; max-width: 400px; border-radius: 12px; }
  .btn-capture { padding: 0.75rem 2rem; background: #dc3545; color: white; border: none; border-radius: 8px; margin: 0.5rem; cursor: pointer; }
  .btn-cancel { padding: 0.75rem 2rem; background: #6c757d; color: white; border: none; border-radius: 8px; margin: 0.5rem; cursor: pointer; }
  .gallery { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem; }
  .photo-card img { width: 100%; height: 150px; object-fit: cover; border-radius: 8px; }
  .logout { background: none; border: 1px solid #ccc; padding: 0.5rem 1rem; border-radius: 8px; cursor: pointer; }
  @media (min-width: 600px) { .gallery { grid-template-columns: repeat(4, 1fr); } }
</style>