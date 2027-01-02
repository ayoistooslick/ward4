class_name PatientVoice
extends Node
## Ward 4 — one patient's voice.
##
## A reusable audio controller for a single patient: an individual profile from
## PatientVoiceData, randomised idle playback, per-line volume/pitch variation,
## a dedicated pair of audio channels (idle + events) on the "Patients" bus,
## a reaction on selection, a treatment-success cue, a death handler with a
## single final breath, and a permanent dead-state lock for the run.
##
## Playback never blocks on audio: the state machine and statistics work in
## headless tests where the audio driver is a dummy.

signal idle_finished(voice: PatientVoice)

## Limit on simultaneous idle vocalisations across the whole ward.
static var active_idles: int = 0
static var max_idle_voices: int = 2

const BUS_NAME := "Patients"
const STATES := ["idle", "calm", "dead"]
const FADE_TIME := 0.45

var bed_id := ""
var patient_id := ""
var profile: Dictionary = {}
var state := "idle"
var active := false
var locked := false
var paused := false

var idle_player: AudioStreamPlayer2D
var event_player: AudioStreamPlayer2D

## Optional stream resolver: func(clip_name: String, is_event: bool) -> AudioStream.
## When empty, clips are loaded from godot/assets/audio/.
var stream_provider: Callable = Callable()

var rng := RandomNumberGenerator.new()
var stats := {
	"idle_scheduled": 0,
	"idle_played": 0,
	"idle_skipped_overlap": 0,
	"react_played": 0,
	"done_played": 0,
	"death_cue_played": 0,
	"idle_stopped": 0,
}
var last_clip := ""

var _timer := 0.0
var _idle_playing := false
var _idle_generation := 0
var _fade_tween: Tween
var _paused_by_state := false


func setup(p_bed: String, p_patient_id: String, run_seed: int = 0) -> void:
	bed_id = p_bed
	patient_id = p_patient_id
	profile = PatientVoiceData.get_profile(patient_id)
	rng.seed = hash("%s:%s:%d" % [p_bed, p_patient_id, run_seed])
	set_meta("pan", PatientVoiceData.pan_for_bed(p_bed))
	_ensure_players()
	_place_players()
	reset_for_run()


func _ensure_players() -> void:
	if idle_player == null:
		idle_player = AudioStreamPlayer2D.new()
		idle_player.name = "Idle"
		add_child(idle_player)
	if event_player == null:
		event_player = AudioStreamPlayer2D.new()
		event_player.name = "Event"
		add_child(event_player)
	for p in [idle_player, event_player]:
		var idx: int = AudioServer.get_bus_index(BUS_NAME)
		p.bus = BUS_NAME if idx != -1 else "Master"
		p.volume_db = 0.0
		p.stream_paused = false
		# Subtle stereo placement from the bed's x position in the room; no
		# distance falloff so quiet voices stay audible.
		p.attenuation = 0.0
		p.max_distance = 100000.0
		p.panning_strength = 0.65
	_place_players()


func _place_players() -> void:
	var pan: float = float(get_meta("pan", 0.0))
	for p in [idle_player, event_player]:
		if p != null:
			p.position = Vector2(pan * 800.0 + 640.0, 0.0)


## Reset the voice for a newly bound shift (waiting state, locks cleared).
func reset_for_run() -> void:
	_stop_idle_now()
	_kill_fade()
	state = "idle"
	active = false
	locked = false
	paused = false
	_timer = 0.0
	last_clip = ""
	for k in stats.keys():
		stats[k] = 0
	if event_player != null:
		event_player.stop()
		event_player.stream_paused = false
	if idle_player != null:
		idle_player.stream_paused = false
		idle_player.volume_db = 0.0


# ── State entry points ──────────────────────────────────────────────────────
## Begin waiting in bed and schedule the first idle sound.
func start_waiting(extra_delay: float = 0.0) -> void:
	if locked:
		return
	state = "idle"
	active = true
	var span: Array = profile.get("start", [3.0, 7.0])
	_timer = rng.randf_range(float(span[0]), float(span[1])) + extra_delay


## Nurse has arrived: stop distress sounds and switch to calm sounds.
func start_treating(extra_delay: float = 2.5) -> void:
	if locked:
		return
	_stop_idle_now()
	state = "calm"
	active = true
	_timer = rng.randf_range(2.8, 4.6) + extra_delay


## Treatment finished: calm state plus one small positive vocal cue.
func on_treat_done(play_cue: bool = true) -> void:
	if locked:
		return
	_stop_idle_now()
	state = "calm"
	active = true
	_paused_by_state = false
	if play_cue:
		_play_done_cue()
	var span: Array = profile.get("calm_interval", [8.0, 14.0])
	_timer = rng.randf_range(float(span[0]), float(span[1]))


## Restored save with the patient already treated: calm, no success cue.
func restore_treated() -> void:
	if locked:
		return
	_stop_idle_now()
	state = "calm"
	active = true
	var span: Array = profile.get("calm_interval", [8.0, 14.0])
	_timer = rng.randf_range(float(span[0]), float(span[1])) + 1.5


## Restored save with the patient already dead: silent forever, no cue.
func restore_dead() -> void:
	_stop_idle_now()
	_kill_fade()
	state = "dead"
	active = false
	locked = true
	if event_player != null:
		event_player.stop()


## Selected by the player: a small, patient-specific vocal reaction.
func on_select() -> bool:
	if locked or paused or not active:
		return false
	if not profile.has("react"):
		return false
	_ensure_players()
	var react: Array = profile["react"]
	var clip_name: String = str(react[0])
	var stream: AudioStream = _resolve(clip_name, false)
	stats["react_played"] += 1
	last_clip = clip_name
	if stream == null:
		return true
	_kill_fade()
	event_player.stream = stream
	event_player.volume_db = float(profile.get("db", -10.0)) + float(react[1])
	var pitch: Array = profile.get("pitch", [0.95, 1.05])
	event_player.pitch_scale = rng.randf_range(float(pitch[0]), float(pitch[1]))
	event_player.play()
	return true


## The patient dies: stop idle audio at once, play one final breath, fade the
## channel out and lock this patient's voice permanently for the run.
## Returns true only for the first call (the cue never repeats).
func on_death() -> bool:
	_stop_idle_now()
	_kill_fade()
	if locked:
		return false
	locked = true
	state = "dead"
	active = false
	if idle_player != null and idle_player.playing:
		# Fade the dedicated idle channel out quickly, then stop it.
		_fade_tween = create_tween()
		_fade_tween.tween_property(idle_player, "volume_db", -50.0, FADE_TIME)
		_fade_tween.tween_callback(func():
			if idle_player != null:
				idle_player.stop()
		)
	_play_death_cue()
	return true


func _play_death_cue() -> void:
	_ensure_players()
	var stream: AudioStream = _resolve(PatientVoiceData.FINAL_BREATH, true)
	stats["death_cue_played"] += 1
	last_clip = PatientVoiceData.FINAL_BREATH
	if stream == null:
		return
	event_player.stream = stream
	event_player.volume_db = -3.0 + rng.randf_range(-1.0, 0.5)
	event_player.pitch_scale = rng.randf_range(0.94, 1.02)
	event_player.play()


func _play_done_cue() -> void:
	_ensure_players()
	var stream: AudioStream = _resolve(PatientVoiceData.TREAT_SUCCESS, true)
	stats["done_played"] += 1
	last_clip = PatientVoiceData.TREAT_SUCCESS
	if stream == null:
		return
	event_player.stream = stream
	event_player.volume_db = float(profile.get("done_db", -5.0))
	var dp: Array = profile.get("done_pitch", [0.95, 1.05])
	event_player.pitch_scale = rng.randf_range(float(dp[0]), float(dp[1]))
	event_player.play()


## Pause/unpause the voice with the rest of the ward (pause menu, portrait,
## tab hidden). Paused voices never schedule or start new sounds.
func set_paused(value: bool) -> void:
	if paused == value:
		return
	paused = value
	_paused_by_state = value
	_ensure_players()
	for p in [idle_player, event_player]:
		if p != null and p.playing:
			p.stream_paused = value


## Permanently stop all output (used when the run is reset or the ward leaves).
func silence() -> void:
	_stop_idle_now()
	_kill_fade()
	locked = true
	active = false
	if event_player != null:
		event_player.stop()


func is_locked() -> bool:
	return locked


# ── Idle scheduling ─────────────────────────────────────────────────────────
func _process(delta: float) -> void:
	if paused or not active or locked:
		return
	_timer -= delta
	if _timer <= 0.0:
		_play_idle()


func _play_idle() -> void:
	_ensure_players()
	if _idle_playing:
		# Never stack two idle clips on one patient channel.
		stats["idle_skipped_overlap"] += 1
		_timer = 0.7
		return
	var span_key := "interval" if state == "idle" else "calm_interval"
	var span: Array = profile.get(span_key, [6.0, 11.0])
	if active_idles >= max_idle_voices:
		stats["idle_skipped_overlap"] += 1
		_timer = rng.randf_range(1.2, 2.6)
		return
	var pool_key := "idle" if state == "idle" else "calm"
	var clip_name: String = _pick_from_pool(profile.get(pool_key, []))
	if clip_name == "":
		_timer = rng.randf_range(float(span[0]), float(span[1]))
		return
	var stream: AudioStream = _resolve(clip_name, false)
	stats["idle_scheduled"] += 1
	last_clip = clip_name
	var length := 1.6
	if stream != null:
		length = maxf(0.4, stream.get_length())
		_kill_fade()
		_idle_generation += 1
		idle_player.stream = stream
		var db: float = float(profile.get("db", -10.0))
		if state == "calm":
			db -= 2.5
		idle_player.volume_db = db + rng.randf_range(-1.5, 1.5)
		var pitch: Array = profile.get("pitch", [0.95, 1.05])
		var pv: float = rng.randf_range(float(pitch[0]), float(pitch[1]))
		if state == "calm":
			pv = lerpf(pv, 1.0, 0.55)
		idle_player.pitch_scale = pv
		idle_player.play()
		_idle_playing = true
		active_idles += 1
		stats["idle_played"] += 1
		var gen: int = _idle_generation
		get_tree().create_timer(length + 0.05, false).timeout.connect(_on_idle_elapsed.bind(gen))
	_timer = rng.randf_range(float(span[0]), float(span[1]))
	# Leave room for the clip itself so the next one does not start on top of it.
	_timer += length


func _on_idle_elapsed(gen: int) -> void:
	if gen != _idle_generation:
		return
	if _idle_playing:
		_release_idle_slot()


func _release_idle_slot() -> void:
	if _idle_playing:
		_idle_playing = false
		active_idles = maxi(0, active_idles - 1)
	idle_finished.emit(self)


func _pick_from_pool(pool: Array) -> String:
	if pool.is_empty():
		return ""
	var total := 0.0
	for entry in pool:
		total += float(entry[1])
	var pick := ""
	# Two draws: avoid repeating the same clip twice in a row when possible.
	for attempt in 2:
		var roll: float = rng.randf() * total
		var acc := 0.0
		for entry in pool:
			acc += float(entry[1])
			if roll <= acc:
				pick = str(entry[0])
				break
		if pick != last_clip or pool.size() == 1:
			break
	return pick


func _stop_idle_now() -> void:
	_idle_generation += 1
	_release_idle_slot()
	if idle_player != null and idle_player.playing:
		idle_player.stop()
		stats["idle_stopped"] += 1
	if idle_player != null:
		idle_player.volume_db = 0.0
		idle_player.stream_paused = false


func _kill_fade() -> void:
	if _fade_tween != null and _fade_tween.is_valid():
		_fade_tween.kill()
	_fade_tween = null


func _resolve(clip_name: String, is_event: bool) -> AudioStream:
	if stream_provider.is_valid():
		return stream_provider.call(clip_name, is_event)
	var path: String = (PatientVoiceData.EVENT_DIR if is_event else PatientVoiceData.PATIENT_DIR) + clip_name + ".ogg"
	if ResourceLoader.exists(path):
		return load(path)
	return null
