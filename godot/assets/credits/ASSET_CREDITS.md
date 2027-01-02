# Ward 4 — Asset Credits

This file records every external asset used by Ward 4, with its creator,
download URL and licence. Original project artwork and audio are authored
in-house and are not listed here.

## Character art

### Primary source (used)

- **Creator:** Raphael Gonçalves (Rgsdev) — twitter @rgs_dev, instagram @rgs_dev, email rgsdev83@gmail.com, patreon patreon.com/rgsdev
- **Pack:** Free CC0 Modular Animated Vector Characters 2D
- **URL:** https://rgsdev.itch.io/free-cc0-modular-animated-vector-characters-2d
- **Downloaded file:** `Free 2D Animated Vector Game Character Sprites.zip`
- **Kept at:** `source-assets/rgs-modular-characters/`
- **Licence:** CC0 1.0 (public domain). Credit not required; recorded here for transparency.
- **Use in Ward 4:** heads, hair, eyes and mouths from the pack were composed into twelve distinct patient faces and one nurse-adjacent set of parts. Clothing was redrawn as hospital gowns. Fantasy accessories, weapons and horns were removed. Heads are rasterised into `godot/assets/art/patient_*_head.png` and expression plates (`face_blink`, `face_react`, `face_treat`, `face_relief`, `face_dead`).
- **Original licence text:** `source-assets/rgs-modular-characters/License.txt`

### Secondary source (downloaded, inspected, not used in the final build)

- **Creator:** Raphael Gonçalves (Rgsdev)
- **Pack:** Free Cartoon Characters 2D Animated
- **URL:** https://rgsdev.itch.io/free-cartoon-characters-2d-animated
- **Downloaded file:** `Cartoon Characters by Rgs_dev.zip`
- **Kept at:** `source-assets/rgs-cartoon-characters/`
- **Licence:** CC BY-SA 4.0
- **Use in Ward 4:** none. The modular CC0 pack provided enough human designs. Kept for reference; if any part is used later, the share-alike terms apply.

## Patient voice audio

All patient voice clips are derived from the following CC0 recordings. They
were trimmed, normalised, split into short cues and used with pitch and timing
variation. Final files live in `godot/assets/audio/patients/` and
`godot/assets/audio/events/`. Raw downloads live in `source-assets/audio-raw/`.

### A. Female Hurt Grunts & Groans
- **Creator:** Nocturnal_Vanguard / AuraVoice
- **URL:** https://opengameart.org/content/female-hurt-grunts-groans
- **Format:** OGG
- **Licence:** CC0
- **Raw file:** `source-assets/audio-raw/female_hurt_grunts_groans_1.ogg`
- **Used for:** female groan and grunt clips (`groan_f_*`, `grunt_f_*`).

### B. Cough (2)
- **Creator:** OwlStorm
- **URL:** https://freesound.org/people/OwlStorm/sounds/151212/
- **Format:** WAV (1.613 s)
- **Licence:** CC0
- **Raw file:** `source-assets/audio-raw/freesound_151212_cough2_hq.mp3`
- **Used for:** cough clips (`cough_b`, `cough_c`).

### C. Cough (3)
- **Creator:** OwlStorm
- **URL:** https://freesound.org/people/OwlStorm/sounds/151217/
- **Format:** WAV (0.898 s)
- **Licence:** CC0
- **Raw file:** `source-assets/audio-raw/freesound_151217_cough3_hq.mp3`
- **Used for:** cough clips (`cough_b`, `cough_c`, `cough_d`).

### D. gasp01.wav
- **Creator:** kokopetiyot
- **URL:** https://freesound.org/people/kokopetiyot/sounds/218410/
- **Format:** WAV (14.722 s)
- **Licence:** CC0
- **Raw file:** `source-assets/audio-raw/freesound_218410_gasp01_hq.mp3`
- **Used for:** gasp clips (`gasp_b`..`gasp_f`).

### E. breathing_sounds.wav
- **Creator:** scottemoil
- **URL:** https://freesound.org/people/scottemoil/sounds/196392/
- **Format:** WAV (50.499 s)
- **Licence:** CC0
- **Raw file:** `source-assets/audio-raw/freesound_196392_breathing_hq.mp3`
- **Used for:** breath clips (`breath_*`), sigh and moan clips.

## Event cues
- `final_breath.ogg` and `treat_success.ogg` are edited from the CC0 sources above (breath and grunt material). No separate source.