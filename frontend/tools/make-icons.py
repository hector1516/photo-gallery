"""Genera la marca y los iconos PWA desde la ilustracion de la camara retro.

Fuente: `frontend/brand-source/IMG_1611.jpeg` (camara instantanea ilustrada).

Salidas:
  frontend/public/brand/camara-retro.png   -> recorte con fondo transparente
  frontend/public/icons/icon-<size>.png    -> icono "any" (transparente)
  frontend/public/icons/icon-maskable-<size>.png -> icono maskable (fondo crema)

Uso:  python frontend/tools/make-icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "brand-source" / "IMG_1611.jpeg"
BRAND_DIR = ROOT / "public" / "brand"
ICONS_DIR = ROOT / "public" / "icons"

CREAM = (243, 231, 211)
KEY = (255, 0, 255)  # color temporal del fondo que se hace transparente

SIZES = [72, 96, 120, 128, 144, 152, 167, 180, 192, 384, 512]


def cut_out_background(image: Image.Image) -> Image.Image:
    """El fondo blanco (conectado al borde) se vuelve transparente."""
    width, height = image.size
    work = image.convert("RGB").copy()
    pixels = work.load()
    for corner in ((0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1)):
        ImageDraw.floodfill(work, corner, KEY, thresh=18)

    rgba = work.convert("RGBA")
    rgba.putdata(
        [
            (0, 0, 0, 0) if pixel[:3] == KEY else (pixel[0], pixel[1], pixel[2], 255)
            for pixel in rgba.getdata()
        ]
    )
    return rgba


def fit(image: Image.Image, box: int) -> Image.Image:
    copy = image.copy()
    copy.thumbnail((box, box), Image.LANCZOS)
    return copy


def paste_center(canvas: Image.Image, image: Image.Image) -> None:
    canvas.paste(image, ((canvas.width - image.width) // 2, (canvas.height - image.height) // 2), image)


def main() -> None:
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    ICONS_DIR.mkdir(parents=True, exist_ok=True)

    source = Image.open(SRC)
    camera = cut_out_background(source)
    bbox = camera.getbbox()
    if bbox is None:
        raise SystemExit("No se encontro la camara en la imagen")
    camera = camera.crop(bbox)

    # Marca grande para login, banner y estados vacios
    brand = fit(camera, 1000)
    brand.save(BRAND_DIR / "camara-retro.png", optimize=True)

    for size in SIZES:
        any_icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        paste_center(any_icon, fit(camera, int(size * 0.88)))
        any_icon.save(ICONS_DIR / f"icon-{size}.png", optimize=True)

        maskable = Image.new("RGBA", (size, size), CREAM + (255,))
        paste_center(maskable, fit(camera, int(size * 0.66)))
        maskable.save(ICONS_DIR / f"icon-maskable-{size}.png", optimize=True)

    print(f"Marca: {BRAND_DIR / 'camara-retro.png'} ({brand.width}x{brand.height})")
    print(f"Iconos: {len(SIZES) * 2} en {ICONS_DIR}")


if __name__ == "__main__":
    main()
