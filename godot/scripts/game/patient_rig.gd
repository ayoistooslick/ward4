class_name PatientRig
extends Node2D
## A patient resting in their bed.
##
## The head is built from the RGS_Dev vector-character pack (see
## tools/art/rgs_patients.mjs); the gown, arms, prop and blanket come from the
## ward art. Every expression is a full head image (head, face_blink,
## face_react, face_treat, face_relief, face_dead) so the rig can swap faces
## without seams.
##
## Motion is deliberately restrained: a slow breathing swell, a small body
## bounce that feels like resting in bed, a slight head tilt and nod, the
## occasional blink and a small expression change. Each patient gets their
## own rhythm from their id and motion data, so nobody moves in sync.

const ART := "res://assets/art/"
const ART_SCALE := 0.5
const DESAT_SHADER := preload("res://shaders/desaturate.gdshader")

const HEAD_TEX := "patient_%s_head"
const OVERLAYS := {
	"blink": "patient_%s_face_blink",
	"react": "patient_%s_face_react",
	"treat": "patient_%s_face_treat",
	"relief": "patient_%s_face_relief",
	"dead": "patient_%s_face_dead",
}
const OVERLAY_NODES := {
	"blink": "FaceBlink",
	"react": "FaceReact",
	"treat": "FaceTreat",
	"relief": "FaceRelief",
	"dead": "FaceDead",
}
const FACE_NODES := OVERLAY_NODES

static var _all_meta: Dictionary = {}

var patient_id := ""
var rig_meta: Dictionary = {}
var visual: Node2D
var bounce: Node2D
var body: Sprite2D
var head_pivot: Node2D
var arm_a_pivot: Node2D
var arm_b_pivot: Node2D
var prop_pivot: Node2D
var head_base: Sprite2D
var anim: AnimationPlayer
var faces: Dictionary = {}
var mat: ShaderMaterial
var status := "waiting"
var current_anim := ""
var base_face := "wait"
var timing: Dictionary = {}


static func _load_all_meta() -> void:
	if not _all_meta.is_empty():
		return
	var f := FileAccess.open(ART + "patient_rig.json", FileAccess.READ)
	if f == null:
		push_error("patient_rig.json missing")
		return
	var parsed = JSON.parse_string(f.get_as_text())
	if parsed is Dictionary:
		_all_meta = parsed


func setup(id: String) -> void:
	patient_id = id
	_load_all_meta()
	rig_meta = _all_meta.get(id, {})
	mat = ShaderMaterial.new()
	mat.shader = DESAT_SHADER
	mat.set_shader_parameter("amount", 0.0)

	visual = Node2D.new()
	visual.name = "Visual"
	visual.scale = Vector2(ART_SCALE, ART_SCALE)
	add_child(visual)
	bounce = Node2D.new()
	bounce.name = "Bounce"
	visual.add_child(bounce)
	var P: Dictionary = rig_meta.get("pivots", {})

	# Far arm first (behind the body), then body, near arm, head, prop.
	if bool(rig_meta.get("hasArmB", false)):
		arm_b_pivot = _pivot("ArmBPivot", P["armB"])
		_add_full("ArmBSprite", "patient_%s_arm_b" % id, arm_b_pivot, Vector2(P["armB"][0], P["armB"][1]), 2)
	body = _add_full("Body", "patient_%s_body" % id, bounce, Vector2.ZERO, 1)
	arm_a_pivot = _pivot("ArmAPivot", P["armA"])
	_add_full("ArmASprite", "patient_%s_arm_a" % id, arm_a_pivot, Vector2(P["armA"][0], P["armA"][1]), 3)
	head_pivot = _pivot("HeadPivot", P["head"])
	head_base = _add_full("HeadBase", HEAD_TEX % id, head_pivot, Vector2(P["head"][0], P["head"][1]), 4)
	for kind in ["blink", "react", "treat", "relief", "dead"]:
		var sp: Sprite2D = _add_full(OVERLAY_NODES[kind], OVERLAYS[kind] % id, head_pivot, Vector2(P["head"][0], P["head"][1]), 5)
		faces[kind] = sp
		sp.visible = false
	if bool(rig_meta.get("hasProp", false)):
		prop_pivot = _pivot("PropPivot", P["prop"])
		_add_full("PropSprite", "patient_%s_prop" % id, prop_pivot, Vector2(P["prop"][0], P["prop"][1]), 6)

	timing = _make_timing()
	anim = AnimationPlayer.new()
	anim.name = "Anim"
	anim.root_node = NodePath("..")
	add_child(anim)
	var lib := AnimationLibrary.new()
	_build_animations(lib)
	anim.add_animation_library("", lib)
	anim.animation_finished.connect(_on_animation_finished)
	play_idle()


func _pivot(node_name: String, p: Array) -> Node2D:
	var n := Node2D.new()
	n.name = node_name
	n.position = Vector2(float(p[0]), float(p[1]))
	bounce.add_child(n)
	return n


func _add_full(node_name: String, tex_name: String, parent: Node, offset_pos: Vector2, z: int) -> Sprite2D:
	var s := Sprite2D.new()
	s.name = node_name
	s.texture = load(ART + tex_name + ".png")
	s.centered = false
	s.position = -offset_pos
	s.z_index = z
	s.material = mat
	parent.add_child(s)
	return s


# ── Per-patient timing ──────────────────────────────────────────────────────
## Every patient gets their own breathing rhythm, bounce timing, head sway,
## blink interval and expression-change moment, derived from their id and
## their condition's motion data.
func _make_timing() -> Dictionary:
	var m: Dictionary = rig_meta.get("motion", {"breath": 1.6, "rate": 0.5, "sway": 1.2, "head": 2.0, "shake": 0.5})
	var style: String = str(rig_meta.get("style", "quiet"))
	var h1: float = float(hash(patient_id) % 10007) / 10007.0
	var h2: float = float(hash(patient_id + "b") % 10009) / 10009.0
	var h3: float = float(hash(patient_id + "c") % 10037) / 10037.0
	var rate: float = float(m.get("rate", 0.5))
	var breath: float = float(m.get("breath", 1.6))
	var sway: float = float(m.get("sway", 1.2))
	var head_deg: float = float(m.get("head", 2.0))
	var L: float = 6.0 + 1.1 * h1
	var breath_period: float = clampf(4.4 - 2.2 * rate, 1.7, 3.8)
	var out := {
		"length": L,
		"h": h1,
		"style": style,
		# breathing swell (scale) and head/bounce amplitudes in local units
		"breath_cycles": maxi(1, int(round(L / breath_period))),
		"bounce_cycles": maxi(1, int(round(L / (2.7 + 0.9 * h2)))),
		"head_cycles": maxi(1, int(round(L / (3.3 + 0.9 * h3)))),
		"breath_amp": 0.0038 + 0.0015 * breath,
		"bounce_amp": 0.75 + 0.30 * breath + 0.45 * h2,
		"sway_rad": deg_to_rad(sway * 0.22),
		"head_rad": deg_to_rad(head_deg * (0.8 + 0.3 * h3)),
		"blink_times": [],
		"react_times": [],
		"react_len": 0.42 + 0.22 * h2,
	}
	# Blink beats: irregular spacing (never perfectly periodic).
	var blink_gap: float = 2.6 + 1.9 * h2
	var bt: float = 0.9 + 2.0 * h3
	while bt < L - 0.25:
		out["blink_times"].append(bt)
		bt += blink_gap * (0.85 + 0.3 * float((int(bt * 13.0) % 7) / 7.0)) + 0.35
	# Expression flickers: cough / wince / gasp styles get two, quiet ones one.
	var count: int = 2 if style in ["cough", "wince", "gasp", "panic", "thrash"] else 1
	for i in count:
		var span: float = (L - 1.4) / float(count)
		out["react_times"].append(0.55 + span * float(i) + span * 0.35 * h1 + 0.3 * h3)
	return out


func _add_anim(lib: AnimationLibrary, anim_name: String, length: float, loop: bool, tracks: Array) -> void:
	var a := Animation.new()
	a.length = length
	a.loop_mode = Animation.LOOP_LINEAR if loop else Animation.LOOP_NONE
	for tr in tracks:
		if tr[0] == "face":
			# tr = ["face", kind] or ["face", kind, [[t0, visible], ...]] for timed faces
			var face_kind: String = tr[1]
			var timed: Array = tr[2] if tr.size() > 2 else []
			for kind in OVERLAY_NODES:
				var t_idx: int = a.add_track(Animation.TYPE_VALUE)
				a.track_set_path(t_idx, "Visual/Bounce/HeadPivot/%s:visible" % OVERLAY_NODES[kind])
				a.value_track_set_update_mode(t_idx, Animation.UPDATE_DISCRETE)
				if kind == face_kind:
					if timed.is_empty():
						a.track_insert_key(t_idx, 0.0, true)
						if not loop:
							a.track_insert_key(t_idx, maxf(0.01, length - 0.01), true)
					else:
						a.track_insert_key(t_idx, 0.0, false)
						for k in timed:
							a.track_insert_key(t_idx, float(k[0]), bool(k[1]))
							a.track_insert_key(t_idx, maxf(0.001, float(k[0]) + float(k[2])) if k.size() > 2 else maxf(0.001, float(k[0]) + 0.12), false)
				else:
					a.track_insert_key(t_idx, 0.0, false)
			continue
		var idx: int = a.add_track(Animation.TYPE_VALUE)
		a.track_set_path(idx, tr[0])
		a.value_track_set_update_mode(idx, Animation.UPDATE_CONTINUOUS)
		var i := 1
		while i + 1 < tr.size():
			a.track_insert_key(idx, float(tr[i]), tr[i + 1])
			i += 2
	lib.add_animation(anim_name, a)


## Sample a smooth, seamless loop. Every component has an integer number of
## cycles inside `length`, so the first and last key match exactly.
func _sample_loop(length: float, body_amp: float, head_amp_scale: float, breath_amp: float, sway_scale: float, samples: int = 44) -> Array:
	var tc: int = int(timing["bounce_cycles"])
	var bc: int = int(timing["breath_cycles"])
	var hc: int = int(timing["head_cycles"])
	var head_rad: float = float(timing["head_rad"]) * head_amp_scale
	var sway_rad: float = float(timing["sway_rad"]) * sway_scale
	var pos := []
	var scl := []
	var rot := []
	var hrot := []
	var hpos := []
	for i in samples + 1:
		var t: float = length * float(i) / float(samples)
		var u: float = float(i) / float(samples)
		var breath: float = 0.5 - 0.5 * cos(TAU * float(bc) * u)
		var bounce: float = 0.5 - 0.5 * cos(TAU * float(tc) * u)
		var hwave: float = sin(TAU * float(hc) * u)
		var chest: float = 0.5 - 0.5 * cos(TAU * float(tc) * u - 0.7)
		pos.append([t, Vector2(0.0, -(body_amp * bounce + body_amp * 0.28 * breath))])
		scl.append([t, Vector2(1.0 + breath_amp * 0.35 * breath, 1.0 + breath_amp * breath)])
		rot.append([t, sway_rad * hwave])
		hrot.append([t, head_rad * (0.62 * sin(TAU * float(hc) * u + 0.7) + 0.38 * sin(TAU * float(bc) * u + 0.35))])
		hpos.append([t, Vector2(0.0, -0.42 * body_amp * chest)])
	return [pos, scl, rot, hrot, hpos]


func _loop_tracks(sampled: Array, prefix: String = "Visual/Bounce") -> Array:
	return [
		[prefix + ":position"] + _flat(sampled[0]),
		[prefix + ":scale"] + _flat(sampled[1]),
		[prefix + ":rotation"] + _flat(sampled[2]),
		[prefix + "/HeadPivot:rotation"] + _flat(sampled[3]),
		[prefix + "/HeadPivot:position"] + _flat(sampled[4]),
	]


func _flat(keys: Array) -> Array:
	var out := []
	for k in keys:
		out.append(k[0])
		out.append(k[1])
	return out


func _blink_track() -> Array:
	var timed := []
	for bt in timing["blink_times"]:
		timed.append([bt, true, 0.10 + 0.04 * float(timing["h"])])
	return ["face", "blink", timed]


func _flicker_track(kind: String) -> Array:
	var timed := []
	var rl: float = float(timing["react_len"])
	for rt in timing["react_times"]:
		timed.append([rt, true, rl])
	return ["face", kind, timed]


func _build_animations(lib: AnimationLibrary) -> void:
	var L: float = float(timing["length"])
	var body_amp: float = float(timing["bounce_amp"])
	var breath_amp: float = float(timing["breath_amp"])

	# ── idle: gentle breathing and bounce, periodic blink and small flicker ─
	var idle_sampled: Array = _sample_loop(L, body_amp, 1.0, breath_amp, 1.0)
	var idle_tracks: Array = _loop_tracks(idle_sampled)
	idle_tracks.append(["face", "wait"])
	if bool(rig_meta.get("blink", true)):
		idle_tracks.append(_blink_track())
	idle_tracks.append(_flicker_track("react"))
	_add_anim(lib, "idle", L, true, idle_tracks)

	# ── react: selected by the player — a small startled lift and look ─────
	var rl: float = 0.62
	var react_tracks: Array = [
		["face", "react"],
		["Visual/Bounce:position", 0.0, Vector2.ZERO, rl * 0.28, Vector2(0.0, -(1.7 + 0.25 * body_amp)), rl * 0.62, Vector2(0.0, 0.15), rl, Vector2.ZERO],
		["Visual/Bounce:scale", 0.0, Vector2.ONE, rl * 0.28, Vector2(1.006, 1.0 + breath_amp * 2.2), rl, Vector2.ONE],
		["Visual/Bounce:rotation", 0.0, 0.0, rl * 0.3, float(timing["sway_rad"]) * 0.9, rl * 0.7, -float(timing["sway_rad"]) * 0.4, rl, 0.0],
		["Visual/Bounce/HeadPivot:rotation", 0.0, 0.0, rl * 0.3, -float(timing["head_rad"]) * 0.75, rl * 0.72, float(timing["head_rad"]) * 0.25, rl, 0.0],
		["Visual/Bounce/HeadPivot:position", 0.0, Vector2.ZERO, rl * 0.3, Vector2(0.8, -1.3), rl * 0.7, Vector2(0.1, 0.1), rl, Vector2.ZERO],
	]
	if bool(rig_meta.get("hasProp", false)):
		react_tracks.append(["Visual/Bounce/PropPivot:rotation", 0.0, 0.0, rl * 0.3, 0.08, rl * 0.7, -0.03, rl, 0.0])
	_add_anim(lib, "react", rl, false, react_tracks)

	# ── treat: soothed while the nurse works beside the bed ───────────────
	var treat_sampled: Array = _sample_loop(2.8, body_amp * 0.55, 0.35, breath_amp * 1.15, 0.3)
	var treat_tracks: Array = _loop_tracks(treat_sampled)
	treat_tracks.append(["face", "treat"])
	_add_anim(lib, "treat", 2.8, true, treat_tracks)

	# ── thumbs_up: successful treatment reaction ───────────────────────────
	var thumb_tracks: Array = [
		["face", "relief"],
		["Visual/Bounce:position", 0.0, Vector2.ZERO, 0.2, Vector2(0.0, -2.8), 0.44, Vector2(0.0, 0.35), 0.64, Vector2(0.0, -1.0), 0.86, Vector2.ZERO],
		["Visual/Bounce:scale", 0.0, Vector2.ONE, 0.2, Vector2(1.025, 1.04), 0.44, Vector2(0.995, 0.99), 0.64, Vector2(1.008, 1.012), 0.86, Vector2.ONE],
		["Visual/Bounce:rotation", 0.0, 0.0, 0.25, float(timing["sway_rad"]) * 1.2, 0.6, -float(timing["sway_rad"]) * 0.6, 0.86, 0.0],
		["Visual/Bounce/HeadPivot:rotation", 0.0, 0.0, 0.24, -float(timing["head_rad"]) * 0.9, 0.52, float(timing["head_rad"]) * 0.3, 0.86, 0.0],
		["Visual/Bounce/HeadPivot:position", 0.0, Vector2.ZERO, 0.24, Vector2(0.0, -1.8), 0.6, Vector2(0.0, 0.2), 0.86, Vector2.ZERO],
	]
	if bool(rig_meta.get("hasArmB", false)):
		thumb_tracks.append(["Visual/Bounce/ArmBPivot:rotation", 0.0, 0.0, 0.25, -0.06, 0.6, 0.0, 0.86, 0.0])
	thumb_tracks.append(["Visual/Bounce/ArmAPivot:rotation", 0.0, 0.0, 0.25, -0.08, 0.6, 0.0, 0.86, 0.0])
	_add_anim(lib, "thumbs_up", 0.86, false, thumb_tracks)

	# ── relief_idle: calm, content resting after treatment ─────────────────
	var relief_sampled: Array = _sample_loop(3.4, body_amp * 0.5, 0.5, breath_amp * 0.9, 0.35)
	var relief_tracks: Array = _loop_tracks(relief_sampled)
	relief_tracks.append(["face", "relief"])
	_add_anim(lib, "relief_idle", 3.4, true, relief_tracks)

	# ── dead: still and peaceful; the bed is closed ────────────────────────
	var dead_tracks: Array = [
		["face", "dead"],
		["Visual/Bounce:position", 0.0, Vector2.ZERO, 0.5, Vector2.ZERO],
		["Visual/Bounce:scale", 0.0, Vector2.ONE, 0.5, Vector2.ONE],
		["Visual/Bounce:rotation", 0.0, 0.0, 0.5, 0.0],
		["Visual/Bounce/HeadPivot:rotation", 0.0, 0.0, 0.5, 0.0],
		["Visual/Bounce/HeadPivot:position", 0.0, Vector2.ZERO, 0.5, Vector2.ZERO],
	]
	if bool(rig_meta.get("hasProp", false)):
		dead_tracks.append(["Visual/Bounce/PropPivot:rotation", 0.0, 0.0, 0.5, 0.0])
	_add_anim(lib, "dead", 0.5, false, dead_tracks)


# ── State playback ──────────────────────────────────────────────────────────
func play(anim_name: String, force: bool = false) -> void:
	if not force and anim_name == current_anim:
		return
	if not anim.has_animation(anim_name):
		return
	current_anim = anim_name
	anim.play(anim_name)


func play_idle() -> void:
	status = "waiting"
	current_anim = ""
	play("idle", true)


func play_react() -> void:
	if status != "waiting":
		return
	current_anim = ""
	play("react", true)


func play_treat() -> void:
	status = "treating"
	current_anim = ""
	play("treat", true)


func play_treated() -> void:
	status = "treated"
	current_anim = ""
	play("thumbs_up", true)


func _on_animation_finished(finished_name: String) -> void:
	if finished_name == "thumbs_up" and status == "treated":
		play("relief_idle", true)
	elif finished_name == "react" and status == "waiting":
		play("idle", true)


func play_dead(reduced_motion: bool = false) -> void:
	status = "dead"
	current_anim = ""
	play("dead", true)
	if reduced_motion:
		set_desat(0.85)
	else:
		var tw := create_tween()
		tw.tween_method(set_desat, 0.0, 0.85, 0.9).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)


func set_desat(v: float) -> void:
	mat.set_shader_parameter("amount", v)


## Apply a patient status without animation (used when restoring a session).
func apply_status(new_status: String, reduced_motion: bool = false) -> void:
	match new_status:
		"treating":
			play_treat()
		"treated":
			play_treated()
		"dead":
			play_dead(reduced_motion)
		_:
			play_idle()
