#!/bin/bash
# Every file the wall needs from one finished film, into public/assets/gate/work/.
#
#   tools/wall-film.sh <name> <wide master> <4:3 master> [still second] [cover x y w h]
#
# The wide master is 1280x720 and the phone's is 896x672 (or larger, in the same shapes), 24 pictures a second, no sound,
# and one time round is what the visitor sees: 7 to 11 seconds. The still is the second shown when nothing may move.
# A dash in place of a master leaves that shape's files as they are.
# On the front page he stands on the left 17 % of the wall and the credit on its lower left corner: nothing to read goes there.
# The cover may be a part of the still, in the wide master's pixels (the same part as `work` in js/gate/wall.js).
# Writes wall-<name>{,-s}.mp4 (H.264), {,-s}-av1.mp4, {,-s}.webp and -t.webp (the cover). Then run tools/wall-light.py.
set -euo pipefail
export SVT_LOG=1
[ $# -ge 3 ] || { sed -n '4,13p' "$0"; exit 2; }
name=$1 wide=$2 phone=$3 at=${4:-0} part=(${@:5:4})
cd "$(dirname "$0")/.."; out=public/assets/gate/work; tmp=$(mktemp -d); trap 'rm -r "$tmp"' EXIT
command -v cwebp > /dev/null || { echo "wall-film: cwebp is missing (brew install webp)"; exit 1; }
flags=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart)
full='scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24'
cut() { # master, suffix, width:height, AV1 quality, H.264 quality, still quality, still size
    local shape; shape=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$1")
    awk -v s="$shape" -v want="$3" 'BEGIN { split(s, a, "x"); split(want, b, ":"); d = a[1] / a[2] - b[1] / b[2]; exit !(d < .01 && d > -.01) }' || { echo "wall-film: $1 is $shape, not the shape of $3"; exit 1; }
    ffmpeg -nostdin -v error -y -i "$1" -an -r 24 -vf "scale=$3:flags=lanczos" -pix_fmt yuv420p -c:v libsvtav1 -preset 4 -crf "$4" -g 240 -svtav1-params tune=0 "${flags[@]}" "$out/wall-$name$2-av1.mp4"
    ffmpeg -nostdin -v error -y -i "$1" -an -r 24 -vf "scale=$3:flags=lanczos" -pix_fmt yuv420p -c:v libx264 -preset slower -profile:v high -crf "$5" -g 48 "${flags[@]}" "$out/wall-$name$2.mp4"
    ffmpeg -nostdin -v error -y -ss "$at" -i "$out/wall-$name$2.mp4" -frames:v 1 -vf "$full" "$tmp/still$2.png"
    cwebp -quiet -q "$6" -m 6 ${7:+-resize $7} "$tmp/still$2.png" -o "$out/wall-$name$2.webp"
}
[ "$wide" = - ] || cut "$wide" '' 1280:720 40 27 80 '960 540'
[ "$phone" = - ] || cut "$phone" -s 896:672 42 28 78
[ "$wide" = - ] || cwebp -quiet -q 80 -m 6 ${part:+-crop ${part[@]}} -resize 400 225 "$tmp/still.png" -o "$out/wall-$name-t.webp"
ls -l "$out/wall-$name"{,-av1,-s,-s-av1}.mp4 | awk '{ printf "%-60s %5.0f KB\n", $NF, $5 / 1024 }'
echo "Next: name it in CLIPS (js/gate/wall.js), then python3 tools/wall-light.py"
