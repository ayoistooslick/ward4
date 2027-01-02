class_name PatientVoiceData
extends RefCounted
## Ward 4 — per-patient voice profiles.
##
## Every patient has a distinct audio identity built from the shared CC0 voice
## library in godot/assets/audio/patients/ and the event cues in
## godot/assets/audio/events/:
##   idle       weighted pool of waiting sounds (breaths, grunts, coughs, gasps)
##   calm       weighted pool after treatment / while the nurse is there
##   interval   [min, max] seconds between idle sounds while waiting
##   calm_interval  [min, max] seconds between sounds in the calm state
##   start      [min, max] first-sound delay when a shift begins
##   db         base volume offset in dB for idle sounds
##   pitch      [min, max] random pitch range for idle sounds
##   react      [clip, db] short reaction when the patient is selected
##   done_db    volume offset for the treatment-success cue
##   done_pitch [min, max] pitch range for the treatment-success cue

const PATIENT_DIR := "res://assets/audio/patients/"
const EVENT_DIR := "res://assets/audio/events/"
const FINAL_BREATH := "final_breath"
const TREAT_SUCCESS := "treat_success"

const PROFILES := {
	# Shift 1
	"paul": {
		"idle": [["breath_strain_a", 0.50], ["breath_strain_b", 0.30], ["grunt_m_a", 0.12], ["groan_m_a", 0.08]],
		"calm": [["breath_calm_a", 0.60], ["breath_soft", 0.40]],
		"interval": [6.5, 12.5], "calm_interval": [8.5, 14.5], "start": [3.2, 7.0],
		"db": -13.0, "pitch": [0.80, 0.90], "react": ["grunt_m_a", -6.0],
		"done_db": -6.0, "done_pitch": [0.86, 0.92],
	},
	"ivan": {
		"idle": [["breath_strain_b", 0.45], ["gasp_c", 0.25], ["grunt_m_c", 0.20], ["breath_calm_c", 0.10]],
		"calm": [["breath_calm_b", 0.60], ["breath_soft", 0.40]],
		"interval": [5.0, 10.5], "calm_interval": [7.5, 13.0], "start": [2.6, 5.5],
		"db": -12.0, "pitch": [0.95, 1.08], "react": ["gasp_c", -4.0],
		"done_db": -5.0, "done_pitch": [1.00, 1.08],
	},
	"sophie": {
		"idle": [["groan_f_a", 0.38], ["grunt_f_b", 0.32], ["grunt_f_d", 0.18], ["breath_strain_a", 0.12]],
		"calm": [["sigh_soft", 0.55], ["breath_calm_a", 0.45]],
		"interval": [4.2, 9.0], "calm_interval": [7.0, 12.0], "start": [2.2, 4.5],
		"db": -9.0, "pitch": [0.97, 1.10], "react": ["grunt_f_c", -4.0],
		"done_db": -5.0, "done_pitch": [1.02, 1.10],
	},
	"derek": {
		"idle": [["cough_a", 0.38], ["cough_c", 0.34], ["breath_strain_a", 0.28]],
		"calm": [["breath_calm_a", 0.65], ["breath_soft", 0.35]],
		"interval": [4.8, 9.6], "calm_interval": [8.0, 13.5], "start": [2.4, 4.8],
		"db": -8.0, "pitch": [0.84, 0.94], "react": ["cough_b", -7.0],
		"done_db": -5.0, "done_pitch": [0.90, 0.98],
	},
	# Shift 2
	"ellen": {
		"idle": [["breath_weak_a", 0.60], ["breath_weak_b", 0.40]],
		"calm": [["breath_calm_c", 0.60], ["sigh_soft", 0.40]],
		"interval": [9.0, 16.5], "calm_interval": [10.0, 16.0], "start": [4.5, 9.0],
		"db": -15.0, "pitch": [0.86, 0.94], "react": ["breath_calm_c", -9.0],
		"done_db": -6.0, "done_pitch": [0.90, 0.96],
	},
	"noah": {
		"idle": [["gasp_a", 0.38], ["breath_strain_b", 0.37], ["gasp_e", 0.25]],
		"calm": [["breath_calm_c", 0.60], ["breath_soft", 0.40]],
		"interval": [4.6, 8.8], "calm_interval": [7.5, 13.0], "start": [2.0, 4.2],
		"db": -12.0, "pitch": [1.00, 1.12], "react": ["gasp_f", -3.0],
		"done_db": -4.0, "done_pitch": [1.04, 1.12],
	},
	"claire": {
		"idle": [["gasp_b", 0.34], ["gasp_long", 0.22], ["gasp_d", 0.22], ["breath_strain_a", 0.22]],
		"calm": [["breath_calm_b", 0.55], ["sigh_soft", 0.45]],
		"interval": [3.4, 7.6], "calm_interval": [7.0, 12.5], "start": [1.8, 3.6],
		"db": -11.0, "pitch": [1.04, 1.16], "react": ["gasp_c", -4.0],
		"done_db": -5.0, "done_pitch": [1.06, 1.14],
	},
	"marcus": {
		"idle": [["breath_calm_a", 0.42], ["grunt_m_c", 0.30], ["breath_strain_b", 0.28]],
		"calm": [["breath_calm_b", 0.60], ["breath_soft", 0.40]],
		"interval": [7.0, 13.0], "calm_interval": [9.0, 15.0], "start": [3.5, 7.5],
		"db": -13.0, "pitch": [0.78, 0.88], "react": ["grunt_m_c", -5.0],
		"done_db": -6.0, "done_pitch": [0.84, 0.92],
	},
	# Shift 3
	"grace": {
		"idle": [["breath_weak_b", 0.62], ["breath_calm_c", 0.38]],
		"calm": [["sigh_soft", 0.50], ["breath_calm_c", 0.50]],
		"interval": [9.5, 17.0], "calm_interval": [10.5, 16.5], "start": [5.0, 9.5],
		"db": -16.0, "pitch": [0.88, 0.96], "react": ["breath_calm_c", -9.0],
		"done_db": -6.0, "done_pitch": [0.92, 0.98],
	},
	"leo": {
		"idle": [["breath_strain_a", 0.40], ["gasp_c", 0.30], ["gasp_a", 0.30]],
		"calm": [["breath_calm_a", 0.60], ["breath_soft", 0.40]],
		"interval": [3.8, 7.4], "calm_interval": [7.5, 12.5], "start": [1.9, 4.0],
		"db": -10.0, "pitch": [0.98, 1.08], "react": ["gasp_e", -3.0],
		"done_db": -4.0, "done_pitch": [1.02, 1.10],
	},
	"amara": {
		"idle": [["breath_weak_a", 0.48], ["breath_calm_b", 0.30], ["moan_f_weak", 0.22]],
		"calm": [["breath_calm_c", 0.55], ["sigh_soft", 0.45]],
		"interval": [7.5, 14.0], "calm_interval": [9.0, 15.0], "start": [4.0, 8.0],
		"db": -14.0, "pitch": [0.92, 1.02], "react": ["moan_f_weak", -6.0],
		"done_db": -6.0, "done_pitch": [0.96, 1.03],
	},
	"ben": {
		"idle": [["breath_strain_a", 0.36], ["grunt_m_a", 0.36], ["grunt_m_c", 0.28]],
		"calm": [["breath_calm_b", 0.60], ["sigh_soft", 0.40]],
		"interval": [4.8, 9.8], "calm_interval": [8.0, 13.5], "start": [2.3, 4.7],
		"db": -10.0, "pitch": [0.86, 0.98], "react": ["grunt_m_c", -3.0],
		"done_db": -5.0, "done_pitch": [0.90, 0.98],
	},
}


static func has_profile(patient_id: String) -> bool:
	return PROFILES.has(patient_id)


static func get_profile(patient_id: String) -> Dictionary:
	return PROFILES.get(patient_id, {})


## Every clip name referenced by any profile (used by tests and preloading).
static func all_clip_names() -> Array:
	var names := {}
	for pid in PROFILES:
		var p: Dictionary = PROFILES[pid]
		for entry in p["idle"] + p["calm"]:
			names[entry[0]] = true
		names[p["react"][0]] = true
	var out := names.keys()
	out.sort()
	return out


## Stereo pan for a bed, from its centre x in the 1280-wide ward.
static func pan_for_bed(bed: String) -> float:
	var rects: Dictionary = CastData.BED_RECTS
	if not rects.has(bed):
		return 0.0
	var r: Rect2 = rects[bed]
	var cx: float = r.position.x + r.size.x * 0.5
	return clampf((cx - 640.0) / 640.0, -1.0, 1.0) * 0.42
