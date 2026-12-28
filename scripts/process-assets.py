#!/usr/bin/env python3
"""
Process Christmas Battle assets into optimized WebP files under public/assets/.
- Chroma key removal for #FF00FF backgrounds with soft edge feathering & magenta despill.
- Outputs:
  - public/assets/avatars/<id>.webp (512x512 RGBA transparent)
  - public/assets/portraits/<id>.webp (256x256 RGBA tightly framed on head/shoulders)
  - public/assets/splash/<id>.webp (720x1280 RGB/WebP <= ~250KB)
  - public/assets/backdrops/<name>.webp (720x1280 RGB/WebP)
  - public/assets/logo.webp (RGBA transparent)
"""
from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src"
OUT = ROOT / "public" / "assets"

CHARS = ["giovanni", "elvira", "roberto", "angelo", "salvatore", "marco", "humberto", "bepi", "enzo"]


def chroma_key_magenta(img: Image.Image, lo: float = 75.0, hi: float = 175.0) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    assert px is not None

    # First pass: key distance to pure magenta (255, 0, 255)
    # Also compute border-aware flood hint to protect small interior magenta accents if any.
    key_r, key_g, key_b = 255.0, 0.0, 255.0
    alpha_map = bytearray(w * h)

    for y in range(h):
        row = y * w
        for x in range(w):
            r, g, b, _ = px[x, y]
            # Strong magenta check: both R and B high, G low
            mag_score = min(r, b) - g
            dist = math.sqrt((r - key_r) ** 2 + (g - key_g) ** 2 + (b - key_b) ** 2)

            if mag_score > 110 and dist < lo:
                a = 0
            elif mag_score > 65 and dist < hi:
                t = (dist - lo) / (hi - lo)
                a = int(max(0.0, min(1.0, t)) * 255)
            else:
                a = 255

            alpha_map[row + x] = a

    # Flood fill from image edges for strict background region so interior purple/pink bows stay solid!
    visited = bytearray(w * h)
    stack: list[tuple[int, int]] = []
    for x in range(w):
        if alpha_map[x] < 230:
            stack.append((x, 0))
            visited[x] = 1
        idx = (h - 1) * w + x
        if alpha_map[idx] < 230:
            stack.append((x, h - 1))
            visited[idx] = 1
    for y in range(h):
        idx0 = y * w
        if alpha_map[idx0] < 230 and not visited[idx0]:
            stack.append((0, y))
            visited[idx0] = 1
        idx1 = y * w + (w - 1)
        if alpha_map[idx1] < 230 and not visited[idx1]:
            stack.append((w - 1, y))
            visited[idx1] = 1

    while stack:
        cx, cy = stack.pop()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx] and alpha_map[nidx] < 250:
                    visited[nidx] = 1
                    stack.append((nx, ny))

    # Also remove enclosed pure-magenta gaps (e.g., between legs, under cape, under scarf)
    # while protecting violet/purple accents like Elvira's bow (which has lower saturation/R).
    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            r, g, b, _ = px[x, y]
            mag_score = min(r, b) - g
            dist = math.sqrt((r - key_r) ** 2 + (g - key_g) ** 2 + (b - key_b) ** 2)
            if not visited[idx] and mag_score > 145 and g < 55 and dist < 120:
                visited[idx] = 1
                alpha_map[idx] = 0
                # Also feather immediate 2px ring
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        nr, ng, nb, _ = px[nx, ny]
                        nmag = min(nr, nb) - ng
                        if nmag > 85 and not visited[nidx]:
                            visited[nidx] = 1
                            alpha_map[nidx] = min(alpha_map[nidx], int(max(0, min(255, (145 - nmag) * 3.5))))

    # Apply alpha only on connected/enclosed background + despill fringe pixels
    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            r, g, b, _ = px[x, y]
            if visited[idx]:
                a = alpha_map[idx]
                if a < 255:
                    # Despill magenta fringe
                    max_rb = max(g, int((r + b) * 0.25))
                    if r > g and b > g:
                        excess = min(r - g, b - g)
                        factor = 0.85 if a < 160 else 0.45
                        r = max(0, int(r - excess * factor))
                        b = max(0, int(b - excess * factor))
                        g = min(255, int(g + excess * 0.08))
                    _ = max_rb
                px[x, y] = (r, g, b, a)
            else:
                # Check if neighbor is transparent for subtle edge despill
                near_bg = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and visited[ny * w + nx] and alpha_map[ny * w + nx] < 128:
                        near_bg = True
                        break
                if near_bg and r > g + 35 and b > g + 35:
                    excess = min(r - g, b - g)
                    r = max(0, int(r - excess * 0.65))
                    b = max(0, int(b - excess * 0.65))
                    px[x, y] = (r, g, b, 255)
                else:
                    px[x, y] = (r, g, b, 255)

    # Smooth alpha slightly on edges
    r_ch, g_ch, b_ch, a_ch = rgba.split()
    a_smooth = a_ch.filter(ImageFilter.GaussianBlur(radius=0.5))
    return Image.merge("RGBA", (r_ch, g_ch, b_ch, a_smooth))


def trim_and_pad(img: Image.Image, target_size: int, margin: float = 0.05) -> Image.Image:
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    w, h = img.size
    inner = int(target_size * (1 - 2 * margin))
    scale = min(inner / w, inner / h)
    nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    canvas.paste(resized, ((target_size - nw) // 2, target_size - nh - int(target_size * margin * 0.6)), resized)
    return canvas


def make_portrait(avatar: Image.Image, size: int = 256) -> Image.Image:
    bbox = avatar.getbbox()
    cropped = avatar.crop(bbox) if bbox else avatar
    w, h = cropped.size
    # Head of a Funko occupies top ~64% of height
    crop_h = int(h * 0.62)
    crop_w = min(w, int(crop_h * 1.05))
    left = max(0, (w - crop_w) // 2)
    head = cropped.crop((left, 0, left + crop_w, crop_h))
    hw, hh = head.size
    side = max(hw, hh)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(head, ((side - hw) // 2, (side - hh) // 2), head)
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def process_pawns() -> None:
    (OUT / "avatars").mkdir(parents=True, exist_ok=True)
    (OUT / "portraits").mkdir(parents=True, exist_ok=True)
    for cid in CHARS:
        src_path = SRC / "pawns" / f"{cid}.jpg"
        if not src_path.exists():
            src_path = SRC / "pawns" / f"{cid}.png"
        if not src_path.exists():
            print(f"[SKIP] missing pawn {cid}")
            continue
        raw = Image.open(src_path)
        keyed = chroma_key_magenta(raw)
        avatar = trim_and_pad(keyed, 512, margin=0.04)
        avatar.save(OUT / "avatars" / f"{cid}.webp", "WEBP", quality=84, method=6)
        portrait = make_portrait(keyed, 256)
        portrait.save(OUT / "portraits" / f"{cid}.webp", "WEBP", quality=84, method=6)
        print(f"[OK] pawn {cid}: avatar + portrait")


def save_cover_webp(src_path: Path, dst_path: Path, w: int = 720, h: int = 1280, quality: int = 78) -> None:
    img = Image.open(src_path).convert("RGB")
    sw, sh = img.size
    target_ratio = w / h
    src_ratio = sw / sh
    if src_ratio > target_ratio:
        nw = int(sh * target_ratio)
        left = (sw - nw) // 2
        img = img.crop((left, 0, left + nw, sh))
    else:
        nh = int(sw / target_ratio)
        top = (sh - nh) // 2
        img = img.crop((0, top, sw, top + nh))
    img = img.resize((w, h), Image.Resampling.LANCZOS)
    img.save(dst_path, "WEBP", quality=quality, method=6)


def process_splashes() -> None:
    (OUT / "splash").mkdir(parents=True, exist_ok=True)
    for cid in CHARS:
        for ext in (".jpg", ".png"):
            src = SRC / "splash" / f"{cid}{ext}"
            if src.exists():
                save_cover_webp(src, OUT / "splash" / f"{cid}.webp", 720, 1280, quality=76)
                print(f"[OK] splash {cid}")
                break


def process_env() -> None:
    (OUT / "backdrops").mkdir(parents=True, exist_ok=True)
    for name in ("stage1", "stage2", "stage3", "stage4", "stage5", "stage6"):
        for ext in (".jpg", ".png"):
            src = SRC / "env" / f"{name}{ext}"
            if src.exists():
                save_cover_webp(src, OUT / "backdrops" / f"{name}.webp", 720, 1280, quality=74)
                print(f"[OK] backdrop {name}")
                break
    for ext in (".jpg", ".png"):
        logo_src = SRC / "env" / f"logo{ext}"
        if logo_src.exists():
            raw = Image.open(logo_src)
            keyed = chroma_key_magenta(raw)
            bbox = keyed.getbbox()
            if bbox:
                keyed = keyed.crop(bbox)
            w, h = keyed.size
            scale = min(800 / w, 460 / h)
            keyed = keyed.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
            keyed.save(OUT / "logo.webp", "WEBP", quality=85, method=6)
            print("[OK] logo")
            break


if __name__ == "__main__":
    process_pawns()
    process_splashes()
    process_env()
