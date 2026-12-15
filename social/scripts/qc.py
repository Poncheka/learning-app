# The check on a rendered Reel. It fails the video when any stretch longer than 12 frames is still: frame to
# frame, fewer than STILL of the pixels change. (Whether moves land on their words is settled before the render,
# by scripts/validate.mjs: the renderer places every move from its trigger word's own timestamp.)
# Usage: python3 scripts/qc.py out/<video>.mp4
import subprocess, sys
import numpy as np

FPS, W, H = 30, 270, 480
STILL, MAX_STILL = 0.0004, 12

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vf', f'scale={W}:{H}', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.int16)
changed = (np.abs(np.diff(frames, axis=0)) > 6).mean(axis=(1, 2))
problems, run = [], 0
for i, c in enumerate(list(changed) + [1.0]):
    if c < STILL:
        run += 1
        continue
    if run > MAX_STILL:
        problems.append(f'still for {run} frames, from {(i - run) / FPS:.2f}s to {i / FPS:.2f}s')
    run = 0
print(f'{len(frames)} frames, least change in any step: {changed.min() * 100:.3f}% of pixels')
if problems:
    print('FAIL'); [print('  ' + p) for p in problems]; sys.exit(1)
print('PASS')
