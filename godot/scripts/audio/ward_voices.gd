class_name WardVoices
extends Node
## Ward 4 — the four patient voices in the ward, one per bed.
##
## Owns one PatientVoice per bed, binds them to the shift's patients, routes
## selection / treatment / death events, pauses with the ward and keeps every
## bed's stereo position tied to its place in the room.

const BED_IDS := ["A", "B", "C", "D"]

var voices: Dictionary = {}
var _run_seed := 0
var _paused := false


func _ready() -> void:
	for bed in BED_IDS:
		var v := PatientVoice.new()
		v.name = "Voice" + bed
		add_child(v)
		voices[bed] = v


## Bind the four patients of a shift. Restores the right voice state for each
## patient status without replaying any cue (safe after a save restore).
func bind(patients: Array, run_seed: int = 0) -> void:
	_run_seed = run_seed
	for i in patients.size():
		var p: Dictionary = patients[i]
		var bed: String = str(p["bed"])
		var v: PatientVoice = voices.get(bed, null)
		if v == null:
			continue
		var pid: String = str(p["id"])
		if v.patient_id != pid or v.profile.is_empty():
			v.setup(bed, pid, run_seed)
		v.paused = false
		v.profile = PatientVoiceData.get_profile(pid)
		v.rng.seed = hash("%s:%s:%d" % [bed, pid, run_seed])
		v.reset_for_run()
		v.set_meta("pan", PatientVoiceData.pan_for_bed(bed))
		match str(p["status"]):
			"treating":
				v.start_treating(float(i) * 0.2)
			"treated":
				v.restore_treated()
			"dead":
				v.restore_dead()
			_:
				v.start_waiting(float(i) * 0.9)
	_apply_paused()


func voice_for(bed: String) -> PatientVoice:
	return voices.get(bed, null)


func on_select(bed: String) -> void:
	var v: PatientVoice = voices.get(bed, null)
	if v != null:
		v.on_select()


func on_treat_start(bed: String) -> void:
	var v: PatientVoice = voices.get(bed, null)
	if v != null:
		v.start_treating()


func on_treat_done(bed: String) -> void:
	var v: PatientVoice = voices.get(bed, null)
	if v != null:
		v.on_treat_done()


func on_death(bed: String) -> void:
	var v: PatientVoice = voices.get(bed, null)
	if v != null:
		v.on_death()


## The shift ended: untreated patients stop their waiting sounds, treated
## patients stay calm, dead patients stay locked and silent.
func on_result(outcome: String) -> void:
	for bed in voices:
		var v: PatientVoice = voices[bed]
		if v.locked:
			continue
		if str(outcome) == "loss" and v.state == "idle":
			v.active = false
			if v.idle_player != null:
				v.idle_player.stop()
		else:
			v.state = "calm"
			v.active = true


func set_paused(value: bool) -> void:
	_paused = value
	_apply_paused()


func _apply_paused() -> void:
	for bed in voices:
		voices[bed].set_paused(_paused)


func silence_all() -> void:
	for bed in voices:
		voices[bed].silence()


func active_idle_count() -> int:
	var n := 0
	for bed in voices:
		if voices[bed]._idle_playing:
			n += 1
	return n
