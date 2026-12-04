import sys
from pathlib import Path

from PIL import Image, ImageDraw

ACCENT = (0xFF, 0x2E, 0x93, 255)
SPLASH_BACKGROUND = (0x0E, 0x0B, 0x10, 255)
WHITE = (255, 255, 255, 255)
SOFT_WHITE = (255, 255, 255, 178)
TILES = ((14, 14, WHITE), (34, 14, SOFT_WHITE), (14, 34, SOFT_WHITE), (34, 34, WHITE))
SUPERSAMPLE = 4

LAUNCHER_SIZES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
SPLASH_SIZES = {
    "mdpi": (320, 480),
    "hdpi": (480, 800),
    "xhdpi": (720, 1280),
    "xxhdpi": (960, 1600),
    "xxxhdpi": (1280, 1920),
}


def icon(size, shape):
    big = size * SUPERSAMPLE
    unit = big / 64
    base = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(base)
    if shape == "circle":
        draw.ellipse((0, 0, big - 1, big - 1), fill=ACCENT)
    else:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=14 * unit, fill=ACCENT)
    for x, y, color in TILES:
        layer = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle(
            (x * unit, y * unit, (x + 16) * unit, (y + 16) * unit), radius=3 * unit, fill=color
        )
        base = Image.alpha_composite(base, layer)
    return base.resize((size, size), Image.LANCZOS)


def splash(width, height):
    image = Image.new("RGBA", (width, height), SPLASH_BACKGROUND)
    size = round(min(width, height) * 0.3)
    image.alpha_composite(icon(size, "square"), ((width - size) // 2, (height - size) // 2))
    return image.convert("RGB")


def main(res):
    for density, size in LAUNCHER_SIZES.items():
        icon(size, "square").save(res / f"mipmap-{density}" / "ic_launcher.png", optimize=True)
        icon(size, "circle").save(res / f"mipmap-{density}" / "ic_launcher_round.png", optimize=True)
    for density, (width, height) in SPLASH_SIZES.items():
        splash(width, height).save(res / f"drawable-port-{density}" / "splash.png", optimize=True)
        splash(height, width).save(res / f"drawable-land-{density}" / "splash.png", optimize=True)
    splash(480, 320).save(res / "drawable" / "splash.png", optimize=True)


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "app/android/app/src/main/res"))
