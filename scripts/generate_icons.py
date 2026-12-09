"""Gera os ícones do PWA do PDF Toolbox.

Uso: python scripts/generate_icons.py
Requer Pillow (já presente em requirements.txt).
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "assets" / "icons"
BG = (9, 11, 10, 255)
GREEN = (179, 243, 106, 255)
INK = (23, 32, 15, 255)
SCALE = 4  # supersampling para bordas suaves


def rounded_icon(size: int, content_ratio: float, background: tuple[int, int, int, int]) -> Image.Image:
    """Desenha o ícone em tamanho `size` com o símbolo ocupando `content_ratio`."""
    canvas = Image.new("RGBA", (size * SCALE, size * SCALE), background)
    draw = ImageDraw.Draw(canvas)
    unit = canvas.width

    # Quadrado verde levemente inclinado, como a marca do site.
    side = unit * content_ratio
    mark = Image.new("RGBA", (canvas.width, canvas.height), (0, 0, 0, 0))
    mark_draw = ImageDraw.Draw(mark)
    inset = (unit - side) / 2
    mark_draw.rounded_rectangle(
        (inset, inset, inset + side, inset + side),
        radius=side * 0.26,
        fill=GREEN,
    )
    mark = mark.rotate(
        -7,
        resample=Image.Resampling.BICUBIC,
        center=(unit / 2, unit / 2),
    )
    canvas.alpha_composite(mark)

    # Três barras que representam as ferramentas, alinhadas verticalmente.
    bar_width = side * 0.085
    gap = side * 0.067
    heights = (0.30, 0.46, 0.35)
    total_width = bar_width * 3 + gap * 2
    start_x = unit / 2 - total_width / 2
    for index, height_ratio in enumerate(heights):
        bar_height = side * height_ratio
        x = start_x + index * (bar_width + gap)
        y = unit / 2 - bar_height / 2
        draw.rounded_rectangle(
            (x, y, x + bar_width, y + bar_height),
            radius=bar_width / 2,
            fill=INK,
        )

    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    ICONS.mkdir(parents=True, exist_ok=True)

    # Ícone padrão: tema escuro com o símbolo da marca.
    rounded_icon(192, 0.58, BG).save(ICONS / "icon-192.png")
    rounded_icon(512, 0.58, BG).save(ICONS / "icon-512.png")

    # Maskable: símbolo menor para respeitar a zona segura dos launchers.
    rounded_icon(512, 0.40, BG).save(ICONS / "icon-maskable-512.png")

    # iOS usa apple-touch-icon sem transparência e com fundo próprio.
    rounded_icon(180, 0.58, BG).save(ICONS / "apple-touch-icon.png")

    rounded_icon(64, 0.62, BG).save(ICONS / "favicon-64.png")
    rounded_icon(32, 0.62, BG).save(ICONS / "favicon-32.png")

    # Versão vetorial do mesmo desenho, usada como favicon de navegadores modernos.
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#090b0a"/>
  <rect x="145" y="145" width="222" height="222" rx="58" fill="#b3f36a" transform="rotate(-7 256 256)"/>
  <rect x="213" y="223" width="19" height="67" rx="9.5" fill="#17200f"/>
  <rect x="246" y="205" width="19" height="102" rx="9.5" fill="#17200f"/>
  <rect x="279" y="217" width="19" height="78" rx="9.5" fill="#17200f"/>
</svg>
"""
    (ICONS / "icon.svg").write_text(svg, encoding="utf-8")

    print("Ícones gerados em", ICONS)


if __name__ == "__main__":
    main()
