import asyncio
import io
import math
import os
import re
import shutil
from pathlib import Path
from typing import Optional

from PIL import Image, ImageDraw, ImageOps

HEX_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
VIDEO_SIZE = 384
SUPERSAMPLE = 2
CANVAS_SIZE = VIDEO_SIZE * SUPERSAMPLE  # 768x768 for smooth anti-aliasing


def _find_binary(name: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    if os.name == "nt":
        local_app = os.environ.get("LOCALAPPDATA", "")
        if local_app:
            winget_dir = Path(local_app) / "Microsoft" / "WinGet" / "Packages"
            if winget_dir.exists():
                for candidate in winget_dir.glob(f"**/{name}.exe"):
                    return str(candidate)
    return name


def parse_hex_color(hex_str: Optional[str], default: tuple[int, int, int] = (20, 20, 24)) -> tuple[int, int, int]:
    if not hex_str or not isinstance(hex_str, str):
        return default
    s = hex_str.strip()
    if not HEX_RE.match(s):
        return default
    return (int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16))


def relative_luminance(rgb: tuple[int, int, int]) -> float:
    r, g, b = rgb
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255.0


def _circle_mask(diameter: int) -> Image.Image:
    mask = Image.new("L", (diameter, diameter), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, diameter - 1, diameter - 1), fill=255)
    return mask


def _has_transparency(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    alpha = img.getchannel("A")
    extrema = alpha.getextrema()
    return extrema[0] < 245


def build_disc_and_overlay(
    disc_path: Path,
    overlay_path: Path,
    *,
    label_scale: int = 38,
    disc_color: str = "#141418",
    tonearm: bool = True,
    cover_bytes: Optional[bytes] = None,
    photo_kind: Optional[str] = None,
) -> None:
    """Generate 384x384 RGBA spinning disc image and static sheen/tonearm overlay."""
    scale = max(0, min(100, int(label_scale)))
    rgb = parse_hex_color(disc_color)
    is_light = relative_luminance(rgb) > 0.55

    w = h = CANVAS_SIZE
    cx = cy = w // 2
    disc_r = int(w * 0.47)

    # --- 1. Spinning disc layer (opaque #0b0d12 background avoids extra overlay pass in FFmpeg) ---
    disc = Image.new("RGBA", (w, h), (11, 13, 18, 255))
    draw = ImageDraw.Draw(disc)

    # Base vinyl disc in custom color
    draw.ellipse(
        (cx - disc_r, cy - disc_r, cx + disc_r, cy + disc_r),
        fill=(*rgb, 255),
    )

    # Concentric vinyl grooves + outer rim drawn on a separate RGBA layer and alpha-composited
    # (Pillow's ImageDraw overwrites alpha on RGBA images instead of blending!)
    grooves_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grooves_layer)
    groove_color = (0, 0, 0, 28) if is_light else (255, 255, 255, 24)
    groove_alt = (0, 0, 0, 14) if is_light else (255, 255, 255, 12)
    start_r = int(disc_r * 0.20)
    end_r = int(disc_r * 0.96)
    for idx, r in enumerate(range(start_r, end_r, 9)):
        col = groove_color if idx % 2 == 0 else groove_alt
        gd.ellipse((cx - r, cy - r, cx + r, cy + r), outline=col, width=2)

    # Subtle outer rim bevel
    rim_col = (0, 0, 0, 60) if is_light else (255, 255, 255, 48)
    gd.ellipse(
        (cx - disc_r + 3, cy - disc_r + 3, cx + disc_r - 3, cy + disc_r - 3),
        outline=rim_col,
        width=5,
    )
    disc.alpha_composite(grooves_layer)

    # Center label (0% = pure disc, 1-99% = circular label, 100% = full disc cover)
    if scale > 0:
        label_r = max(12, int(disc_r * (scale / 100.0)))
        diam = label_r * 2
        label_layer = Image.new("RGBA", (diam, diam), (0, 0, 0, 0))
        mask = _circle_mask(diam)

        cover_img: Optional[Image.Image] = None
        if cover_bytes:
            try:
                cover_img = Image.open(io.BytesIO(cover_bytes)).convert("RGBA")
            except Exception:
                cover_img = None

        if cover_img is not None:
            is_sticker = photo_kind == "sticker" or _has_transparency(cover_img)
            if is_sticker:
                # Choose clean contrasting backdrop behind transparent stickers
                if scale >= 98:
                    bg_rgba = (*rgb, 255)
                else:
                    bg_rgba = (24, 24, 27, 255) if is_light else (244, 241, 234, 255)
                bg = Image.new("RGBA", (diam, diam), bg_rgba)
                pad = max(6, int(label_r * 0.14))
                inner = max(16, diam - pad * 2)
                fitted = cover_img.copy()
                fitted.thumbnail((inner, inner), Image.Resampling.LANCZOS)
                ox = (diam - fitted.width) // 2
                oy = (diam - fitted.height) // 2
                bg.alpha_composite(fitted, (ox, oy))
                label_layer.paste(bg, (0, 0), mask)
            else:
                fitted = ImageOps.fit(cover_img, (diam, diam), method=Image.Resampling.LANCZOS)
                label_layer.paste(fitted, (0, 0), mask)
        else:
            # Default vintage warm-red vinyl label
            ld = ImageDraw.Draw(label_layer)
            ld.ellipse((0, 0, diam - 1, diam - 1), fill=(185, 38, 38, 255))
            inner_r1 = int(label_r * 0.72)
            ld.ellipse(
                (label_r - inner_r1, label_r - inner_r1, label_r + inner_r1, label_r + inner_r1),
                fill=(220, 68, 42, 255),
            )
            inner_r2 = int(label_r * 0.34)
            ld.ellipse(
                (label_r - inner_r2, label_r - inner_r2, label_r + inner_r2, label_r + inner_r2),
                fill=(245, 158, 11, 255),
            )
            ring_r = int(label_r * 0.86)
            ld.ellipse(
                (label_r - ring_r, label_r - ring_r, label_r + ring_r, label_r + ring_r),
                outline=(255, 255, 255, 130),
                width=4,
            )

        disc.alpha_composite(label_layer, (cx - label_r, cy - label_r))

        if scale < 99:
            ring_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            rd = ImageDraw.Draw(ring_layer)
            border_col = (0, 0, 0, 75) if is_light else (255, 255, 255, 65)
            rd.ellipse(
                (cx - label_r, cy - label_r, cx + label_r, cy + label_r),
                outline=border_col,
                width=3,
            )
            disc.alpha_composite(ring_layer)

    # Spindle hole (alpha-composited rim)
    spindle_r = max(10, int(disc_r * 0.05))
    spindle_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    spd = ImageDraw.Draw(spindle_layer)
    spd.ellipse(
        (cx - spindle_r, cy - spindle_r, cx + spindle_r, cy + spindle_r),
        fill=(11, 13, 18, 255),
        outline=(255, 255, 255, 95),
        width=3,
    )
    disc.alpha_composite(spindle_layer)

    disc_final = disc.convert("RGB").resize((VIDEO_SIZE, VIDEO_SIZE), Image.Resampling.LANCZOS)
    disc_final.save(disc_path, "PNG")

    # --- 2. Static overlay layer (vinyl sheen + optional tonearm) ---
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)

    # Subtle diagonal specular highlight wedges inside the vinyl circle
    sheen = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sheen)
    sd.pieslice((cx - disc_r, cy - disc_r, cx + disc_r, cy + disc_r), start=210, end=250, fill=(255, 255, 255, 28))
    sd.pieslice((cx - disc_r, cy - disc_r, cx + disc_r, cy + disc_r), start=30, end=68, fill=(255, 255, 255, 20))
    overlay.alpha_composite(sheen)

    if tonearm:
        px, py = int(w * 0.84), int(h * 0.16)
        mx, my = int(w * 0.74), int(h * 0.56)
        hx, hy = int(w * 0.64), int(h * 0.67)

        # Drop shadow
        od.line([(px + 6, py + 8), (mx + 6, my + 8), (hx + 6, hy + 8)], fill=(0, 0, 0, 110), width=18, joint="curve")
        # Metallic arm shaft
        od.line([(px, py), (mx, my), (hx, hy)], fill=(215, 220, 228, 255), width=13, joint="curve")
        od.line([(px - 2, py - 2), (mx - 2, my - 2), (hx - 2, hy - 2)], fill=(255, 255, 255, 160), width=4, joint="curve")

        # Pivot assembly
        od.ellipse((px - 36, py - 36, px + 36, py + 36), fill=(52, 58, 68, 255), outline=(165, 174, 186, 255), width=5)
        od.ellipse((px - 14, py - 14, px + 14, py + 14), fill=(228, 232, 238, 255))

        # Headshell cartridge polygon rotated along arm angle
        ang = math.atan2(hy - my, hx - mx)
        cos_a, sin_a = math.cos(ang), math.sin(ang)
        rect = [(-12, -14), (42, -14), (42, 14), (-12, 14)]
        poly = [(hx + rx * cos_a - ry * sin_a, hy + rx * sin_a + ry * cos_a) for rx, ry in rect]
        od.polygon(poly, fill=(30, 36, 46, 255), outline=(170, 178, 190, 255))

    overlay_final = overlay.resize((VIDEO_SIZE, VIDEO_SIZE), Image.Resampling.LANCZOS)
    overlay_final.save(overlay_path, "PNG")


async def get_audio_info(audio_path: Path) -> tuple[float, str]:
    """Return (duration_sec, audio_codec_name) in one ffprobe call."""
    cmd = [
        _find_binary("ffprobe"),
        "-v", "error",
        "-select_streams", "a:0",
        "-show_entries", "format=duration:stream=codec_name",
        "-of", "default=noprint_wrappers=1",
        str(audio_path),
    ]
    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    stdout, _ = await proc.communicate()
    duration = 0.0
    codec = ""
    for line in stdout.decode("utf-8", errors="replace").splitlines():
        if line.startswith("duration="):
            try:
                duration = max(0.0, float(line.split("=", 1)[1].strip()))
            except ValueError:
                pass
        elif line.startswith("codec_name="):
            codec = line.split("=", 1)[1].strip().lower()
    return duration, codec


async def get_audio_duration(audio_path: Path) -> float:
    duration, _ = await get_audio_info(audio_path)
    return duration


async def render_spin_loop(
    disc_path: Path,
    overlay_path: Path,
    loop_path: Path,
    *,
    rpm: float = 12.0,
    fps: int = 24,
) -> Path:
    """
    Render exactly ONE seamless 360-degree vinyl revolution as a baseline H.264 MP4 loop.
    At 12 RPM this encodes only 120 frames (5s) instead of 1,650 frames (55s), giving >15x speedup.
    """
    safe_rpm = rpm if rpm > 0 else 12.0
    rev_sec = 60.0 / safe_rpm
    loop_frames = max(fps, round(rev_sec * fps))

    filter_complex = (
        f"[0:v]loop=loop=-1:size=1:start=0,setpts=N/({fps}*TB),"
        f"rotate=2*PI*n/{loop_frames}:ow={VIDEO_SIZE}:oh={VIDEO_SIZE}:c=0x0b0d12[rot];"
        f"[rot][1:v]overlay=0:0:eof_action=repeat,format=yuv420p[vout]"
    )

    cmd = [
        _find_binary("ffmpeg"),
        "-y",
        "-i", str(disc_path),
        "-i", str(overlay_path),
        "-filter_complex", filter_complex,
        "-map", "[vout]",
        "-frames:v", str(loop_frames),
        "-r", str(fps),
        "-c:v", "libx264",
        "-preset", "superfast",
        "-profile:v", "main",
        "-level", "3.1",
        "-bf", "0",
        "-g", str(loop_frames),
        "-keyint_min", str(loop_frames),
        "-sc_threshold", "0",
        "-crf", "26",
        "-maxrate", "450k",
        "-bufsize", "900k",
        "-pix_fmt", "yuv420p",
        "-threads", "2",
        "-an",
        str(loop_path),
    ]

    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    _, stderr = await proc.communicate()
    if proc.returncode != 0:
        err = stderr.decode("utf-8", errors="replace")[-400:]
        raise RuntimeError(f"FFmpeg spin loop failed: {err}")
    if not loop_path.exists() or loop_path.stat().st_size == 0:
        raise RuntimeError("Spin loop MP4 is missing or empty")
    return loop_path


async def mux_video_note_segment(
    loop_path: Path,
    audio_path: Path,
    output_path: Path,
    *,
    start_sec: float = 0.0,
    duration_sec: float = 60.0,
    audio_codec: str = "",
) -> Path:
    """Stream-copy loop the 1-revolution vinyl MP4 over the audio segment (<1s on low CPU)."""
    dur = max(1.0, min(60.0, float(duration_sec)))
    can_copy_audio = audio_codec == "aac" and start_sec <= 0.01

    audio_args = (
        ["-c:a", "copy"]
        if can_copy_audio
        else ["-c:a", "aac", "-b:a", "96k", "-ar", "44100"]
    )

    cmd = [
        _find_binary("ffmpeg"),
        "-y",
        "-stream_loop", "-1",
        "-i", str(loop_path),
        "-ss", f"{start_sec:.3f}",
        "-t", f"{dur:.3f}",
        "-i", str(audio_path),
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "copy",
        *audio_args,
        "-t", f"{dur:.3f}",
        "-shortest",
        "-movflags", "+faststart",
        str(output_path),
    ]

    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    _, stderr = await proc.communicate()
    if proc.returncode != 0 and can_copy_audio:
        # Fallback to AAC re-encode if stream-copying container audio fails
        return await mux_video_note_segment(
            loop_path,
            audio_path,
            output_path,
            start_sec=start_sec,
            duration_sec=duration_sec,
            audio_codec="",
        )
    if proc.returncode != 0:
        err = stderr.decode("utf-8", errors="replace")[-400:]
        raise RuntimeError(f"FFmpeg mux failed: {err}")
    if not output_path.exists() or output_path.stat().st_size == 0:
        raise RuntimeError("Rendered MP4 is missing or empty")
    return output_path


async def render_video_note_segment(
    disc_path: Path,
    overlay_path: Path,
    audio_path: Path,
    output_path: Path,
    *,
    rpm: float = 12.0,
    start_sec: float = 0.0,
    duration_sec: float = 60.0,
) -> Path:
    """Render a square 384x384 spinning vinyl MP4 compatible with Telegram sendVideoNote."""
    loop_path = output_path.with_name(f"loop_{output_path.stem}.mp4")
    try:
        await render_spin_loop(disc_path, overlay_path, loop_path, rpm=rpm)
        _, codec = await get_audio_info(audio_path)
        return await mux_video_note_segment(
            loop_path,
            audio_path,
            output_path,
            start_sec=start_sec,
            duration_sec=duration_sec,
            audio_codec=codec,
        )
    finally:
        if loop_path.exists():
            try:
                loop_path.unlink()
            except OSError:
                pass
