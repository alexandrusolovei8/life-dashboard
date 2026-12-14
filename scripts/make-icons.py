"""App icon: a cinnabar seal (印章) with 活 (huó, "life"), matching the habit stamps."""
from PIL import Image, ImageDraw, ImageFont
import sys

CINNABAR = (194, 59, 46)
PAPER = (255, 246, 240)
FONT = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"

def find_sc_index():
    for i in range(10):
        try:
            f = ImageFont.truetype(FONT, 20, index=i)
            if "SC" in " ".join(f.getname()):
                return i
        except OSError:
            break
    return 0

SC = find_sc_index()

def icon(size, inset_ratio=0.0, out="icon.png", rounded=False):
    s = 4  # draw large, then downscale for smooth edges
    W = size * s
    img = Image.new("RGB", (W, W), CINNABAR)
    d = ImageDraw.Draw(img)
    pad = int(W * inset_ratio)  # safe area for maskable icons
    # inner seal border
    b = pad + int((W - 2 * pad) * 0.12)
    width = max(int(W * 0.028), 2)
    d.rounded_rectangle([b, b, W - b, W - b], radius=int(W * 0.06), outline=PAPER, width=width)
    # the character
    font = ImageFont.truetype(FONT, int((W - 2 * pad) * 0.56), index=SC)
    bbox = d.textbbox((0, 0), "活", font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((W - tw) / 2 - bbox[0], (W - th) / 2 - bbox[1]), "活", font=font, fill=PAPER)
    img = img.resize((size, size), Image.LANCZOS)
    if rounded:  # preview only: how iOS will mask it
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size, size], radius=int(size * 0.225), fill=255)
        bg = Image.new("RGB", (size, size), (237, 241, 239))
        bg.paste(img, (0, 0), mask)
        img = bg
    img.save(out)

icon(180, out="apple-icon.png")
icon(512, out="icon.png")
icon(192, out="icon-192.png")
icon(512, out="icon-512.png")
icon(512, inset_ratio=0.1, out="icon-maskable-512.png")
icon(64, out="favicon-64.png")
icon(360, out="preview.png", rounded=True)
Image.open("favicon-64.png").convert("RGBA").save("favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
print("SC index", SC)
