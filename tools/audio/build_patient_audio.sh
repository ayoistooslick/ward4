#!/usr/bin/env bash
# Ward 4 — build the patient voice library from the raw CC0 recordings.
#
# Sources (kept in source-assets/audio-raw/, see godot/assets/credits/ASSET_CREDITS.md):
#   female_hurt_grunts_groans_1.ogg  Nocturnal_Vanguard / AuraVoice, CC0 (OpenGameArt)
#   freesound_151212_cough2_hq.mp3   OwlStorm, CC0 (Freesound 151212)
#   freesound_151217_cough3_hq.mp3   OwlStorm, CC0 (Freesound 151217)
#   freesound_218410_gasp01_hq.mp3   kokopetiyot, CC0 (Freesound 218410)
#   freesound_196392_breathing_hq.mp3 scottemoil, CC0 (Freesound 196392)
#
# Each output clip is: cut to a single vocalisation (silence trimmed), a short
# fade, gentle EQ, loudness-normalised, and encoded to mono Ogg Vorbis.
# Pitch/timing variants are made with asetrate + atempo (pitch and formant
# shift, no time-stretch artefacts).
#
# Usage: bash tools/audio/build_patient_audio.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RAW="$ROOT/source-assets/audio-raw"
OUT="$ROOT/godot/assets/audio/patients"
EVENTS="$ROOT/godot/assets/audio/events"
mkdir -p "$OUT" "$EVENTS"

FF="ffmpeg -hide_banner -loglevel error -y"
SR=44100

# clip <src> <start> <end> <dest> [pitch=1.0] [lowpass_hz] [fade_out_s] [gain_db] [extra_filter]
clip() {
  local src="$1" ss="$2" to="$3" dest="$4" pitch="${5:-1.0}" lp="${6:-0}" fade="${7:-0.08}" gain="${8:-0}" extra="${9:-}"
  local dur
  dur=$(awk -v a="$ss" -v b="$to" -v p="$pitch" 'BEGIN{printf "%.4f", (b-a)/p}')
  local filters="highpass=f=70"
  # pitch shift preserving duration: asetrate up/down then atempo compensates
  if [ "$pitch" != "1.0" ]; then
    local rate
    rate=$(awk -v p="$pitch" 'BEGIN{printf "%.0f", 44100*p}')
    local inv
    inv=$(awk -v p="$pitch" 'BEGIN{printf "%.5f", 1/p}')
    filters="$filters,asetrate=$rate,aresample=$SR,atempo=$inv"
  fi
  if [ "$lp" != "0" ]; then filters="$filters,lowpass=f=$lp"; fi
  if [ -n "$extra" ]; then filters="$filters,$extra"; fi
  local fo_start
  fo_start=$(awk -v d="$dur" -v f="$fade" 'BEGIN{printf "%.3f", d-f}')
  filters="$filters,afade=t=in:st=0:d=0.025,afade=t=out:st=$fo_start:d=$fade"
  filters="$filters,loudnorm=I=-21:TP=-1.5:LRA=7:print_format=summary,volume=${gain}dB"
  $FF -ss "$ss" -to "$to" -i "$src" -af "$filters" -ac 1 -ar "$SR" -c:a libvorbis -q:a 5 "$dest"
  printf '  %-28s %5.2fs\n' "$(basename "$dest")" "$dur"
}

echo "Voice clips -> godot/assets/audio/patients/"
# ── A. Female hurt grunts & groans (Nocturnal_Vanguard / AuraVoice, CC0) ──
G="$RAW/female_hurt_grunts_groans_1.ogg"
clip "$G" 0.30 1.16 "$OUT/grunt_f_a.ogg"
clip "$G" 2.05 2.72 "$OUT/grunt_f_b.ogg"
clip "$G" 3.68 4.16 "$OUT/grunt_f_c.ogg"
clip "$G" 4.88 6.12 "$OUT/groan_f_a.ogg" 1.0 0 0.12
clip "$G" 7.28 8.12 "$OUT/grunt_f_d.ogg"
clip "$G" 9.27 10.31 "$OUT/groan_f_b.ogg" 1.0 0 0.12
clip "$G" 11.64 12.58 "$OUT/moan_f_weak.ogg" 0.94 4200 0.18
# Male variants: same CC0 takes transposed down (pitch + formant).
clip "$G" 2.05 2.72 "$OUT/grunt_m_a.ogg" 0.72
clip "$G" 3.68 4.16 "$OUT/grunt_m_c.ogg" 0.74
clip "$G" 4.88 6.12 "$OUT/groan_m_a.ogg" 0.70 0 0.14
clip "$G" 11.64 12.58 "$OUT/moan_m_weak.ogg" 0.68 4000 0.2

# ── B/C. Coughs (OwlStorm, CC0) ──
clip "$RAW/freesound_151212_cough2_hq.mp3" 0.00 0.99 "$OUT/cough_a.ogg" 1.0 0 0.1
clip "$RAW/freesound_151217_cough3_hq.mp3" 0.00 0.77 "$OUT/cough_b.ogg" 1.0 0 0.08
clip "$RAW/freesound_151212_cough2_hq.mp3" 0.00 0.99 "$OUT/cough_c.ogg" 0.82 3800 0.1
clip "$RAW/freesound_151217_cough3_hq.mp3" 0.00 0.77 "$OUT/cough_d.ogg" 1.12 0 0.08

# ── D. Gasps (kokopetiyot, CC0) ──
GA="$RAW/freesound_218410_gasp01_hq.mp3"
clip "$GA" 0.85 1.74 "$OUT/gasp_a.ogg" 1.0 0 0.1
clip "$GA" 2.08 2.96 "$OUT/gasp_b.ogg" 1.0 0 0.1
clip "$GA" 3.14 3.58 "$OUT/gasp_c.ogg" 1.0 0 0.08
clip "$GA" 4.44 6.98 "$OUT/gasp_long.ogg" 1.0 0 0.2
clip "$GA" 7.34 8.56 "$OUT/gasp_d.ogg" 1.0 0 0.14
clip "$GA" 9.76 10.19 "$OUT/gasp_e.ogg" 1.0 0 0.08
clip "$GA" 10.88 11.18 "$OUT/gasp_f.ogg" 1.0 0 0.06

# ── E. Breathing (scottemoil, CC0) ──
BR="$RAW/freesound_196392_breathing_hq.mp3"
clip "$BR" 0.90 3.20 "$OUT/breath_calm_a.ogg" 1.0 0 0.2
clip "$BR" 3.70 6.18 "$OUT/breath_calm_b.ogg" 1.0 0 0.2
clip "$BR" 14.72 15.98 "$OUT/breath_calm_c.ogg" 1.0 0 0.14
clip "$BR" 43.04 45.60 "$OUT/breath_soft.ogg" 1.0 0 0.22
# Strained: faster, tighter, brighter. Weak: slower, duller, lower.
clip "$BR" 14.72 15.98 "$OUT/breath_strain_a.ogg" 1.16 5200 0.12
clip "$BR" 3.70 5.20 "$OUT/breath_strain_b.ogg" 1.22 5600 0.12
clip "$BR" 0.90 3.20 "$OUT/breath_weak_a.ogg" 0.86 2600 0.22
clip "$BR" 14.72 15.98 "$OUT/breath_weak_b.ogg" 0.82 2400 0.16
clip "$BR" 43.04 45.60 "$OUT/sigh_soft.ogg" 0.92 3000 0.3

echo "Event cues -> godot/assets/audio/events/"
# Death: one subdued, non-graphic final exhale (slow, quiet, fades away).
clip "$BR" 3.70 6.18 "$EVENTS/final_breath.ogg" 0.78 2400 1.5
# Treatment success: a small warm breath of relief.
clip "$BR" 43.04 45.10 "$EVENTS/treat_success.ogg" 1.06 0 0.5

echo "Done."
