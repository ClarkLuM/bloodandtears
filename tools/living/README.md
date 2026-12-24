# Moving raid pictures
Makes the 8-second loops on the Raids page from the raid loading screens. Needs Python with opencv-python and numpy, and ffmpeg.

    cd tools/living
    python3 make_barrow.py          # master.mp4 (Barrow Deeps)
    python3 make.py onyxia          # m-onyxia.mp4
    python3 make.py hyjal           # m-hyjal.mp4

Then shrink each one, a 1600 wide copy and a 900 wide `-sm` one for phones:

    ffmpeg -i m-onyxia.mp4 -vf "scale=1600:-2:flags=lanczos,hqdn3d=1.5:1.5:4:4" -c:v libx264 -preset veryslow -crf 31 -pix_fmt yuv420p -an -movflags +faststart -g 192 ../../public/art/living/onyxia.mp4

The matching `.webp` stills are the first frame. To add a raid, add its files to `LIVING` in `public/index.html`.
