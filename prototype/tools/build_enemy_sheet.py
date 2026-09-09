#!/usr/bin/env python3
"""Normalize a generated 5x5 enemy sheet and export five CSS animation strips."""

from collections import deque
from pathlib import Path
import argparse

from PIL import Image


ROWS = ("idle", "attack", "special", "hurt", "death")
FRAMES = 5
FRAME_SIZE = 256
RESAMPLE = getattr(getattr(Image, "Resampling", Image), "LANCZOS", Image.LANCZOS)


def is_checker(pixel):
    red, green, blue, _ = pixel
    return max(red, green, blue) - min(red, green, blue) <= 7 and min(red, green, blue) >= 180


def remove_connected_checkerboard(image):
    image = image.convert("RGBA")
    pixels = image.load()
    width, height = image.size
    queue = deque()
    seen = set()
    for x in range(width):
        queue.extend(((x, 0), (x, height - 1)))
    for y in range(height):
        queue.extend(((0, y), (width - 1, y)))
    while queue:
        x, y = queue.popleft()
        if x < 0 or y < 0 or x >= width or y >= height or (x, y) in seen:
            continue
        seen.add((x, y))
        if not is_checker(pixels[x, y]):
            continue
        red, green, blue, _ = pixels[x, y]
        pixels[x, y] = (red, green, blue, 0)
        queue.extend(((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)))
    return image


def build(source, output_dir, enemy_id):
    source_image = remove_connected_checkerboard(Image.open(source))
    normalized = Image.new("RGBA", (FRAME_SIZE * FRAMES, FRAME_SIZE * len(ROWS)))
    for row, animation in enumerate(ROWS):
        strip = Image.new("RGBA", (FRAME_SIZE * FRAMES, FRAME_SIZE))
        for column in range(FRAMES):
            left = round(column * source_image.width / FRAMES)
            right = round((column + 1) * source_image.width / FRAMES)
            top = round(row * source_image.height / len(ROWS))
            bottom = round((row + 1) * source_image.height / len(ROWS))
            frame = source_image.crop((left, top, right, bottom))
            frame.thumbnail((FRAME_SIZE, FRAME_SIZE), RESAMPLE)
            canvas = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE))
            canvas.alpha_composite(frame, ((FRAME_SIZE - frame.width) // 2, FRAME_SIZE - frame.height))
            strip.alpha_composite(canvas, (column * FRAME_SIZE, 0))
            normalized.alpha_composite(canvas, (column * FRAME_SIZE, row * FRAME_SIZE))
        strip.save(output_dir / f"{enemy_id}_{animation}.png", optimize=True)
    normalized.save(output_dir.parent / "source-sheets" / f"{enemy_id}_sheet.png", optimize=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("enemy_id")
    parser.add_argument("--output-dir", type=Path, default=Path("img/enemies/animated"))
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir.parent / "source-sheets").mkdir(parents=True, exist_ok=True)
    build(args.source, args.output_dir, args.enemy_id)


if __name__ == "__main__":
    main()
