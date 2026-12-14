"""Cuts a zoomed-in trailer from a raw landscape recording (tools/record_video.mjs), for Playgama's catalog.
usage: python zoom_trailer.py <raw video> <start s> <length s> <out.mp4> [zoom 1.35] [shift 0.06]
The camera follows the hero, so a centre crop keeps him in the middle while the zoom makes the monk, the
mobs and the damage numbers read at the catalog's card size (a full 1200-unit landscape view shows them
small). The crop sits `shift` of the frame's height lower than the centre, so it drops the top HUD whole
instead of slicing it. No opening still, no sound, H.264 (CRF 20) at 60 fps, index up front, not
fragmented (docs/store.md "Video")."""
import subprocess
import sys


def main():
    if len(sys.argv) < 5:
        sys.exit(__doc__)
    raw, start, length, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
    zoom = float(sys.argv[5]) if len(sys.argv) > 5 else 1.35
    shift = float(sys.argv[6]) if len(sys.argv) > 6 else 0.06
    w, h = 1920, 1080
    cw, ch = round(w / zoom / 2) * 2, round(h / zoom / 2) * 2
    x, y = (w - cw) // 2, min(h - ch, (h - ch) // 2 + round(h * shift))
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(length), "-i", raw,
         "-vf", f"crop={cw}:{ch}:{x}:{y},scale={w}:{h}:flags=lanczos,setsar=1,fps=60,format=yuv420p",
         "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-movflags", "+faststart", out],
        check=True,
    )


if __name__ == "__main__":
    main()
