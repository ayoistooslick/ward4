extends Node
## Autoload "Sound": calm garden soundtrack, ward ambience and gentle
## interaction sounds, with independent music and effects volume plus mute.

const AUDIO_DIR := "res://assets/audio/"
const SFX := ["select", "walk", "treatStart", "treatDone", "death", "shiftClear", "shiftLoss", "pause", "resume", "ui"]

var settings: Dictionary = SaveCodec.default_settings()
var music: AudioStreamPlayer
var ambient: AudioStreamPlayer
var _pool: Array = []
var _streams: Dictionary = {}
var _next := 0
var _started := false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_setup_buses()
	_streams["music"] = load(AUDIO_DIR + "music.mp3")
	_streams["ambient"] = load(AUDIO_DIR + "ambient.mp3")
	for name in SFX:
		_streams[name] = load(AUDIO_DIR + name + ".mp3")
	music = AudioStreamPlayer.new()
	music.name = "Music"
	music.bus = "Music"
	if _streams["music"] != null:
		_streams["music"].loop = true
		music.stream = _streams["music"]
	add_child(music)
	ambient = AudioStreamPlayer.new()
	ambient.name = "Ambient"
	ambient.bus = "Music"
	if _streams["ambient"] != null:
		_streams["ambient"].loop = true
		ambient.stream = _streams["ambient"]
	add_child(ambient)
	for i in 6:
		var p := AudioStreamPlayer.new()
		p.name = "Sfx%d" % i
		p.bus = "SFX"
		add_child(p)
		_pool.append(p)


func _setup_buses() -> void:
	for bus_name in ["Music", "SFX", "Patients"]:
		var idx: int = AudioServer.get_bus_index(bus_name)
		if idx == -1:
			AudioServer.add_bus()
			idx = AudioServer.bus_count - 1
			AudioServer.set_bus_name(idx, bus_name)
			AudioServer.set_bus_send(idx, "Master")


func start_music() -> void:
	if _started:
		return
	_started = true
	if music.stream != null and not music.playing:
		music.play()
	if ambient.stream != null and not ambient.playing:
		ambient.play()


func apply_settings(new_settings: Dictionary, persist: bool = true) -> void:
	settings = SaveCodec.sanitize_settings(new_settings)
	var music_idx: int = AudioServer.get_bus_index("Music")
	var sfx_idx: int = AudioServer.get_bus_index("SFX")
	if music_idx >= 0:
		var mv: float = float(settings["music"])
		AudioServer.set_bus_mute(music_idx, mv <= 0.001)
		AudioServer.set_bus_volume_db(music_idx, linear_to_db(maxf(0.0001, mv * 0.9)))
	if sfx_idx >= 0:
		var sv: float = float(settings["sfx"])
		AudioServer.set_bus_mute(sfx_idx, sv <= 0.001)
		AudioServer.set_bus_volume_db(sfx_idx, linear_to_db(maxf(0.0001, sv)))
	# Patient voices sit on their own bus so they can be balanced separately
	# from the interaction effects and the soundtrack.
	var pat_idx: int = AudioServer.get_bus_index("Patients")
	if pat_idx >= 0:
		var pv: float = float(settings.get("patients", 0.8))
		AudioServer.set_bus_mute(pat_idx, pv <= 0.001)
		AudioServer.set_bus_volume_db(pat_idx, linear_to_db(maxf(0.0001, pv)))
	AudioServer.set_bus_mute(AudioServer.get_bus_index("Master"), bool(settings["muted"]))
	if persist:
		Save.save_settings(settings)


func play(sfx_name: String, volume_scale: float = 1.0) -> void:
	if bool(settings.get("muted", false)) or float(settings.get("sfx", 0.0)) <= 0.001:
		return
	if not _streams.has(sfx_name) or _streams[sfx_name] == null:
		return
	var p: AudioStreamPlayer = null
	for i in _pool.size():
		var cand: AudioStreamPlayer = _pool[(_next + i) % _pool.size()]
		if not cand.playing:
			p = cand
			_next = (_next + i + 1) % _pool.size()
			break
	if p == null:
		p = _pool[_next]
		_next = (_next + 1) % _pool.size()
	p.stream = _streams[sfx_name]
	p.volume_db = linear_to_db(clampf(volume_scale, 0.01, 2.0))
	p.play()
