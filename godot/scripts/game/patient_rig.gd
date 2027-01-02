class_name PatientRig
extends Node2D
## A patient in their bed: layered hand-drawn parts (body + blanket, head,
## arms, condition prop, four face overlays) animated with an AnimationPlayer
## whose idle, treatment, thumbs-up and resting animations are tailored to
## each patient's condition and personality.

const ART := "res://assets/art/"
const ART_SCALE := 0.5
const DESAT_SHADER := preload("res://shaders/desaturate.gdshader")

static var _all_meta: Dictionary = {}

var patient_id := ""
var rig_meta: Dictionary = {}
var visual: Node2D
var body: Sprite2D
var head_pivot: Node2D
var arm_a_pivot: Node2D
var arm_b_pivot: Node2D
var prop_pivot: Node2D
var anim: AnimationPlayer
var faces: Dictionary = {}
var mat: ShaderMaterial
var status := "waiting"
var current_anim := ""
var base_face := "wait"

const FACE_NODES := {"wait": "FaceWait", "treat": "FaceTreat", "relief": "FaceRelief", "dead": "FaceDead"}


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
	var P: Dictionary = rig_meta.get("pivots", {})

	# Far arm first (behind the body), then body, near arm, head, prop.
	if bool(rig_meta.get("hasArmB", false)):
		arm_b_pivot = _pivot("ArmBPivot", P["armB"])
		_add_full("ArmBSprite", "patient_%s_arm_b" % id, arm_b_pivot, Vector2(P["armB"][0], P["armB"][1]), 2)
	body = _add_full("Body", "patient_%s_body" % id, visual, Vector2.ZERO, 1)
	arm_a_pivot = _pivot("ArmAPivot", P["armA"])
	_add_full("ArmASprite", "patient_%s_arm_a" % id, arm_a_pivot, Vector2(P["armA"][0], P["armA"][1]), 3)
	head_pivot = _pivot("HeadPivot", P["head"])
	_add_full("HeadSprite", "patient_%s_head" % id, head_pivot, Vector2(P["head"][0], P["head"][1]), 4)
	for kind in ["wait", "treat", "relief", "dead"]:
		var sp: Sprite2D = _add_full(FACE_NODES[kind], "patient_%s_face_%s" % [id, kind], head_pivot, Vector2(P["head"][0], P["head"][1]), 5)
		faces[kind] = sp
		sp.visible = kind == "wait"
	if bool(rig_meta.get("hasProp", false)):
		prop_pivot = _pivot("PropPivot", P["prop"])
		_add_full("PropSprite", "patient_%s_prop" % id, prop_pivot, Vector2(P["prop"][0], P["prop"][1]), 6)

	anim = AnimationPlayer.new()
	anim.name = "Anim"
	anim.root_node = NodePath("..")
	add_child(anim)
	var lib := AnimationLibrary.new()
	_build_animations(lib)
	anim.add_animation_library("", lib)
	play_idle()


func _pivot(node_name: String, p: Array) -> Node2D:
	var n := Node2D.new()
	n.name = node_name
	n.position = Vector2(float(p[0]), float(p[1]))
	visual.add_child(n)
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


func _add_anim(lib: AnimationLibrary, anim_name: String, length: float, loop: bool, tracks: Array) -> void:
	var a := Animation.new()
	a.length = length
	a.loop_mode = Animation.LOOP_LINEAR if loop else Animation.LOOP_NONE
	var face_kind := ""
	for tr in tracks:
		if tr[0] == "face":
			face_kind = tr[1]
			continue
		var idx: int = a.add_track(Animation.TYPE_VALUE)
		a.track_set_path(idx, tr[0])
		a.value_track_set_update_mode(idx, Animation.UPDATE_CONTINUOUS)
		var i := 1
		while i + 1 < tr.size():
			a.track_insert_key(idx, float(tr[i]), tr[i + 1])
			i += 2
	if face_kind != "":
		for kind in ["wait", "treat", "relief", "dead"]:
			var t_idx: int = a.add_track(Animation.TYPE_VALUE)
			a.track_set_path(t_idx, "Visual/HeadPivot/%s:visible" % FACE_NODES[kind])
			a.value_track_set_update_mode(t_idx, Animation.UPDATE_DISCRETE)
			a.track_insert_key(t_idx, 0.0, kind == face_kind)
	lib.add_animation(anim_name, a)


func _breath_keys(rate: float, length: float, amp: float) -> Array:
	# A smooth breathing cycle with `cycles` full breaths inside the loop.
	var cycles: int = maxi(1, int(round(amp * 0.001 + rate * length)))
	var keys := []
	for i in cycles * 2 + 1:
		var t: float = length * float(i) / float(cycles * 2)
		var inhale: bool = i % 2 == 1
		keys.append([t, Vector2(1.0 + (0.006 if inhale else 0.0), 1.0 + (amp * 0.0012 if inhale else 0.0))])
	return keys


func _build_animations(lib: AnimationLibrary) -> void:
	var m: Dictionary = rig_meta.get("motion", {"breath": 1.6, "rate": 0.5, "sway": 1.2, "head": 2.0, "shake": 0.5})
	var style: String = rig_meta.get("style", "quiet")
	var breath: float = float(m["breath"])
	var rate: float = float(m["rate"])
	var head_amp: float = deg_to_rad(float(m["head"]))
	var sway: float = float(m["sway"])
	var head_base: float = deg_to_rad(float(rig_meta.get("pivots", {}).get("face_rot", 0.0)))
	var L := 3.0
	var has_arm_b: bool = bool(rig_meta.get("hasArmB", false))
	var has_prop: bool = bool(rig_meta.get("hasProp", false))

	# ── idle: condition-specific waiting behaviour ─────────────────────────
	var idle_tracks: Array = [
		["face", "wait"],
		["Visual/Body:scale", 0.0, Vector2(1, 1), 0.4, Vector2(1.004, 1.0 + breath * 0.006), 0.8, Vector2(1, 1), 1.2, Vector2(1.004, 1.0 + breath * 0.006), 1.6, Vector2(1, 1), 2.0, Vector2(1.004, 1.0 + breath * 0.006), 2.4, Vector2(1, 1), 2.8, Vector2(1.004, 1.0 + breath * 0.006), 3.0, Vector2(1, 1)],
		["Visual/HeadPivot:rotation", 0.0, 0.0, 0.75, head_amp * 0.5, 1.5, -head_amp * 0.5, 2.25, head_amp * 0.4, 3.0, 0.0],
		["Visual/Body:position", 0.0, Vector2(0, 0), 0.4, Vector2(0, -0.4 - breath * 0.2), 0.8, Vector2(0, 0), 1.2, Vector2(0, -0.4 - breath * 0.2), 1.6, Vector2(0, 0), 2.0, Vector2(0, -0.4 - breath * 0.2), 2.4, Vector2(0, 0), 2.8, Vector2(0, -0.4 - breath * 0.2), 3.0, Vector2(0, 0)],
	]
	match style:
		"cough":
			idle_tracks += [
				["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.75, 0.0, 0.85, -0.22, 0.95, 0.05, 1.05, -0.2, 1.15, 0.04, 1.25, -0.16, 1.45, 0.0, 3.0, 0.0],
				["Visual/HeadPivot:rotation", 0.0, head_base, 0.75, head_base, 0.85, head_base + 0.08, 0.95, head_base + 0.02, 1.05, head_base + 0.09, 1.15, head_base + 0.02, 1.25, head_base + 0.06, 1.45, head_base, 3.0, head_base],
				["Visual/Body:position", 0.0, Vector2(0, 0), 0.75, Vector2(0, 0), 0.88, Vector2(0, 1.6), 1.0, Vector2(0, -0.6), 1.12, Vector2(0, 1.2), 1.4, Vector2(0, 0), 3.0, Vector2(0, 0)],
			]
		"thrash":
			idle_tracks = [
				["face", "wait"],
				["Visual/Body:rotation", 0.0, -0.028, 0.5, 0.032, 1.0, -0.02, 1.5, 0.03, 2.0, -0.03, 2.5, 0.022, 3.0, -0.028],
				["Visual/Body:scale", 0.0, Vector2(1, 1), 0.5, Vector2(1.01, 1.025), 1.0, Vector2(0.995, 1.0), 1.5, Vector2(1.008, 1.02), 2.0, Vector2(1, 1), 2.5, Vector2(1.01, 1.02), 3.0, Vector2(1, 1)],
				["Visual/HeadPivot:rotation", 0.0, head_base - 0.07, 0.5, head_base + 0.08, 1.0, head_base - 0.05, 1.5, head_base + 0.07, 2.0, head_base - 0.08, 2.5, head_base + 0.04, 3.0, head_base - 0.07],
				["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.4, -0.2, 0.9, 0.15, 1.4, -0.22, 2.0, 0.12, 2.6, -0.15, 3.0, 0.0],
			]
			if has_arm_b:
				idle_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 0.4, 0.18, 0.9, -0.14, 1.4, 0.2, 2.0, -0.12, 2.6, 0.14, 3.0, 0.0])
		"gasp":
			idle_tracks = [
				["face", "wait"],
				["Visual/Body:scale", 0.0, Vector2(1, 1), 0.18, Vector2(1.012, 1.045), 0.36, Vector2(1, 1), 0.62, Vector2(1.012, 1.045), 0.8, Vector2(1, 1), 1.1, Vector2(1.012, 1.045), 1.28, Vector2(1, 1), 1.6, Vector2(1.012, 1.04), 1.78, Vector2(1, 1), 2.1, Vector2(1.012, 1.045), 2.28, Vector2(1, 1), 2.6, Vector2(1.01, 1.04), 2.8, Vector2(1, 1), 3.0, Vector2(1, 1)],
				["Visual/Body:position", 0.0, Vector2(0, 0), 0.18, Vector2(0, -1.2), 0.36, Vector2(0, 0), 0.62, Vector2(0, -1.2), 0.8, Vector2(0, 0), 1.1, Vector2(0, -1.2), 1.28, Vector2(0, 0), 1.6, Vector2(0, -1.1), 1.78, Vector2(0, 0), 2.1, Vector2(0, -1.2), 2.28, Vector2(0, 0), 2.6, Vector2(0, -1.0), 2.8, Vector2(0, 0), 3.0, Vector2(0, 0)],
				["Visual/HeadPivot:rotation", 0.0, head_base, 0.3, head_base + head_amp * 0.6, 0.7, head_base - head_amp * 0.5, 1.2, head_base + head_amp * 0.5, 1.7, head_base - head_amp * 0.4, 2.3, head_base + head_amp * 0.5, 2.8, head_base, 3.0, head_base],
				["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.3, 0.07, 0.7, 0.0, 1.2, 0.07, 1.7, 0.0, 2.3, 0.07, 2.8, 0.0, 3.0, 0.0],
			]
		"panic":
			idle_tracks = [
				["face", "wait"],
				["Visual/HeadPivot:rotation", 0.0, head_base, 0.25, head_base + 0.06, 0.5, head_base - 0.05, 0.75, head_base + 0.06, 1.0, head_base - 0.05, 1.25, head_base + 0.06, 1.5, head_base - 0.05, 1.75, head_base + 0.06, 2.0, head_base - 0.05, 2.25, head_base + 0.06, 2.5, head_base - 0.05, 2.75, head_base + 0.05, 3.0, head_base],
				["Visual/Body:position", 0.0, Vector2(0, 0), 0.3, Vector2(0.8, 0), 0.6, Vector2(-0.8, 0), 0.9, Vector2(0.7, 0), 1.2, Vector2(-0.7, 0), 1.5, Vector2(0.8, 0), 1.8, Vector2(-0.7, 0), 2.1, Vector2(0.6, 0), 2.4, Vector2(-0.6, 0), 2.7, Vector2(0.5, 0), 3.0, Vector2(0, 0)],
				["Visual/Body:scale", 0.0, Vector2(1, 1), 0.5, Vector2(1.006, 1.02), 1.0, Vector2(1, 1), 1.5, Vector2(1.006, 1.02), 2.0, Vector2(1, 1), 2.5, Vector2(1.006, 1.02), 3.0, Vector2(1, 1)],
				["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.4, -0.06, 0.8, 0.03, 1.2, -0.06, 1.6, 0.03, 2.0, -0.05, 2.4, 0.03, 2.8, -0.04, 3.0, 0.0],
			]
			if has_prop:
				idle_tracks.append(["Visual/PropPivot:rotation", 0.0, 0.0, 0.2, 0.14, 0.4, -0.12, 0.6, 0.14, 0.8, -0.12, 1.0, 0.14, 1.2, -0.12, 1.4, 0.1, 1.6, 0.0, 3.0, 0.0])
		"wince":
			idle_tracks = [
				["face", "wait"],
				["Visual/Body:position", 0.0, Vector2(0, 0), 0.1, Vector2(-0.9, 0), 0.2, Vector2(0.8, 0), 0.3, Vector2(-0.7, 0), 0.4, Vector2(0.8, 0), 0.5, Vector2(-0.8, 0), 0.6, Vector2(0.7, 0), 0.7, Vector2(-0.8, 0), 0.8, Vector2(0.6, 0), 1.2, Vector2(0, 0), 1.5, Vector2(-0.8, 0), 1.6, Vector2(0.7, 0), 1.7, Vector2(-0.7, 0), 1.8, Vector2(0.7, 0), 1.9, Vector2(-0.6, 0), 2.0, Vector2(0.6, 0), 2.1, Vector2(-0.7, 0), 2.2, Vector2(0, 0), 3.0, Vector2(0, 0)],
				["Visual/HeadPivot:rotation", 0.0, head_base, 0.2, head_base - 0.035, 0.4, head_base + 0.03, 0.6, head_base - 0.03, 0.8, head_base, 1.6, head_base - 0.03, 1.8, head_base + 0.03, 2.0, head_base, 2.5, head_base + 0.02, 3.0, head_base],
				["Visual/Body:scale", 0.0, Vector2(1, 1), 0.5, Vector2(1.008, 1.0 + breath * 0.01), 1.0, Vector2(1, 1), 1.5, Vector2(1.008, 1.0 + breath * 0.01), 2.0, Vector2(1, 1), 2.5, Vector2(1.008, 1.0 + breath * 0.01), 3.0, Vector2(1, 1)],
				["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.2, -0.05, 0.4, 0.02, 0.6, -0.05, 0.8, 0.0, 1.6, -0.06, 1.8, 0.02, 2.0, 0.0, 3.0, 0.0],
			]
			if has_arm_b:
				idle_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 0.25, 0.04, 0.5, -0.03, 0.75, 0.04, 1.0, 0.0, 1.7, 0.04, 1.9, -0.03, 2.1, 0.0, 3.0, 0.0])
		"curl":
			idle_tracks = [
				["face", "wait"],
				["Visual/HeadPivot:rotation", 0.0, head_base, 0.75, head_base + head_amp * 0.7, 1.5, head_base - head_amp * 0.4, 2.25, head_base + head_amp * 0.5, 3.0, head_base],
				["Visual/Body:scale", 0.0, Vector2(1, 1), 0.5, Vector2(1.006, 1.0 + breath * 0.014), 1.0, Vector2(1, 1), 1.5, Vector2(1.006, 1.0 + breath * 0.014), 2.0, Vector2(1, 1), 2.5, Vector2(1.006, 1.0 + breath * 0.014), 3.0, Vector2(1, 1)],
				["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.6, -0.05, 1.2, 0.03, 1.8, -0.05, 2.4, 0.03, 3.0, 0.0],
			]
			if has_arm_b:
				idle_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 0.6, 0.04, 1.2, -0.03, 1.8, 0.04, 2.4, -0.03, 3.0, 0.0])
		_:
			# quiet / still
			if has_arm_b:
				idle_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 0.75, 0.03, 1.5, -0.02, 2.25, 0.025, 3.0, 0.0])
	_add_anim(lib, "idle", L, true, idle_tracks)

	# ── treat: soothed while the nurse works beside the bed ───────────────
	var treat_tracks: Array = [
		["face", "treat"],
		["Visual/Body:scale", 0.0, Vector2(1, 1), 0.6, Vector2(1.004, 1.014), 1.2, Vector2(1, 1), 1.8, Vector2(1.004, 1.014), 2.4, Vector2(1, 1)],
		["Visual/HeadPivot:rotation", 0.0, head_base, 0.6, head_base - head_amp * 0.35, 1.2, head_base, 1.8, head_base - head_amp * 0.3, 2.4, head_base],
		["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.6, -0.03, 1.2, 0.0, 1.8, -0.03, 2.4, 0.0],
		["Visual/Body:position", 0.0, Vector2(0, 0), 1.2, Vector2(0, 0), 2.4, Vector2(0, 0)],
	]
	if has_arm_b:
		treat_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 1.2, 0.02, 2.4, 0.0])
	if has_prop:
		treat_tracks.append(["Visual/PropPivot:rotation", 0.0, 0.0, 2.4, 0.0])
	_add_anim(lib, "treat", 2.4, true, treat_tracks)

	# ── thumbs_up: successful treatment reaction ───────────────────────────
	var thumb_tracks: Array = [
		["face", "relief"],
		["Visual/Body:scale", 0.0, Vector2(1, 1), 0.2, Vector2(1.03, 1.05), 0.45, Vector2(0.995, 0.99), 0.65, Vector2(1.01, 1.015), 0.9, Vector2(1, 1)],
		["Visual/Body:position", 0.0, Vector2(0, 0), 0.2, Vector2(0, -3.0), 0.45, Vector2(0, 0.4), 0.65, Vector2(0, -1.0), 0.9, Vector2(0, 0)],
		["Visual/HeadPivot:rotation", 0.0, head_base, 0.25, head_base - head_amp * 0.8 - 0.04, 0.55, head_base + 0.03, 0.9, head_base],
		["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.25, -0.08, 0.6, 0.0, 0.9, 0.0],
	]
	if has_arm_b:
		thumb_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 0.25, -0.07, 0.6, 0.0, 0.9, 0.0])
	_add_anim(lib, "thumbs_up", 0.9, false, thumb_tracks)

	# ── relief_idle: calm, content resting after treatment ─────────────────
	var relief_tracks: Array = [
		["face", "relief"],
		["Visual/Body:scale", 0.0, Vector2(1, 1), 0.75, Vector2(1.004, 1.012), 1.5, Vector2(1, 1), 2.25, Vector2(1.004, 1.012), 3.0, Vector2(1, 1)],
		["Visual/HeadPivot:rotation", 0.0, head_base, 0.75, head_base - 0.03, 1.5, head_base + 0.02, 2.25, head_base - 0.025, 3.0, head_base],
		["Visual/ArmAPivot:rotation", 0.0, 0.0, 1.5, -0.02, 3.0, 0.0],
		["Visual/Body:position", 0.0, Vector2(0, 0), 1.5, Vector2(0, -0.2), 3.0, Vector2(0, 0)],
	]
	if has_arm_b:
		relief_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 1.5, 0.015, 3.0, 0.0])
	if has_prop:
		relief_tracks.append(["Visual/PropPivot:rotation", 0.0, 0.0, 3.0, 0.0])
	_add_anim(lib, "relief_idle", 3.0, true, relief_tracks)

	# ── dead: still, peaceful; the bed is closed ───────────────────────────
	var dead_tracks: Array = [
		["face", "dead"],
		["Visual/Body:scale", 0.0, Vector2(1, 1), 0.5, Vector2(1, 1)],
		["Visual/Body:rotation", 0.0, 0.0, 0.5, 0.0],
		["Visual/Body:position", 0.0, Vector2(0, 0), 0.5, Vector2(0, 0)],
		["Visual/HeadPivot:rotation", 0.0, head_base, 0.5, head_base],
		["Visual/ArmAPivot:rotation", 0.0, 0.0, 0.5, 0.0],
	]
	if has_arm_b:
		dead_tracks.append(["Visual/ArmBPivot:rotation", 0.0, 0.0, 0.5, 0.0])
	if has_prop:
		dead_tracks.append(["Visual/PropPivot:rotation", 0.0, 0.0, 0.5, 0.0])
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


func play_treat() -> void:
	status = "treating"
	current_anim = ""
	play("treat", true)


func play_treated() -> void:
	status = "treated"
	current_anim = ""
	play("thumbs_up", true)
	anim.animation_finished.connect(_on_thumbs_finished, CONNECT_ONE_SHOT)


func _on_thumbs_finished(finished_name: String) -> void:
	if finished_name == "thumbs_up" and status == "treated":
		play("relief_idle", true)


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
