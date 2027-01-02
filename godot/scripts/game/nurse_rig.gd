class_name NurseRig
extends Node2D
## The nurse: a cut-out character rigged on Godot's Skeleton2D / Bone2D
## system with an AnimationPlayer library (idle, walk in several directions,
## turn, settle, treat, thumbs-up, happy, concerned) and separate face
## expression overlays. Every view shares the same design anchors.

const ART := "res://assets/art/"
const ART_SCALE := 0.5

var meta: Dictionary = {}
var visual: Node2D
var skeleton: Skeleton2D
var anim: AnimationPlayer
var bones: Dictionary = {}
var sprites: Dictionary = {}

var view := "front"
var facing := 1
var expression := "open"
var base_expression := "open"
var current_anim := ""

var _blink_timer := 2.0
var _blink_left := 0.0
var _pending_after_settle := ""

const P := {
	"hip": "Skeleton/hip:position",
	"torso": "Skeleton/hip/torso:rotation",
	"head": "Skeleton/hip/torso/head:rotation",
	"alu": "Skeleton/hip/torso/arm_l_upper:rotation",
	"alf": "Skeleton/hip/torso/arm_l_upper/arm_l_fore:rotation",
	"hl": "Skeleton/hip/torso/arm_l_upper/arm_l_fore/hand_l:rotation",
	"aru": "Skeleton/hip/torso/arm_r_upper:rotation",
	"arf": "Skeleton/hip/torso/arm_r_upper/arm_r_fore:rotation",
	"hr": "Skeleton/hip/torso/arm_r_upper/arm_r_fore/hand_r:rotation",
	"llu": "Skeleton/hip/leg_l_upper:rotation",
	"lll": "Skeleton/hip/leg_l_upper/leg_l_lower:rotation",
	"shl": "Skeleton/hip/leg_l_upper/leg_l_lower/shoe_l:rotation",
	"rlu": "Skeleton/hip/leg_r_upper:rotation",
	"rll": "Skeleton/hip/leg_r_upper/leg_r_lower:rotation",
	"shr": "Skeleton/hip/leg_r_upper/leg_r_lower/shoe_r:rotation",
}


func _ready() -> void:
	_build()


func _load_meta() -> void:
	var f := FileAccess.open(ART + "nurse_rig.json", FileAccess.READ)
	if f == null:
		push_error("nurse_rig.json missing")
		return
	var parsed = JSON.parse_string(f.get_as_text())
	if parsed is Dictionary:
		meta = parsed


func _build() -> void:
	_load_meta()
	visual = Node2D.new()
	visual.name = "Visual"
	visual.scale = Vector2(ART_SCALE * facing, ART_SCALE)
	add_child(visual)

	skeleton = Skeleton2D.new()
	skeleton.name = "Skeleton"
	visual.add_child(skeleton)

	_add_bone("hip", skeleton, Vector2(0, -94))
	_add_bone("torso", bones["hip"], Vector2(0, -4))
	_add_bone("head", bones["torso"], Vector2(0, -56))
	_add_bone("arm_l_upper", bones["torso"], Vector2(-26, -46))
	_add_bone("arm_l_fore", bones["arm_l_upper"], Vector2(0, 42))
	_add_bone("hand_l", bones["arm_l_fore"], Vector2(0, 28))
	_add_bone("arm_r_upper", bones["torso"], Vector2(26, -46))
	_add_bone("arm_r_fore", bones["arm_r_upper"], Vector2(0, 42))
	_add_bone("hand_r", bones["arm_r_fore"], Vector2(0, 28))
	_add_bone("leg_l_upper", bones["hip"], Vector2(-11, 2))
	_add_bone("leg_l_lower", bones["leg_l_upper"], Vector2(0, 42))
	_add_bone("shoe_l", bones["leg_l_lower"], Vector2(0, 38))
	_add_bone("leg_r_upper", bones["hip"], Vector2(11, 2))
	_add_bone("leg_r_lower", bones["leg_r_upper"], Vector2(0, 42))
	_add_bone("shoe_r", bones["leg_r_lower"], Vector2(0, 38))

	# z-order within the character
	_make("skirt", bones["hip"], -2)
	var leg_parts := [
		["leg_l_upper", "leg_upper"], ["leg_l_lower", "leg_lower"], ["shoe_l", "shoe_front"],
		["leg_r_upper", "leg_upper"], ["leg_r_lower", "leg_lower"], ["shoe_r", "shoe_front"],
	]
	for lp in leg_parts:
		sprites[lp[0]] = _make_part(lp[1], bones[lp[0]], -4)

	_make("torso_front", bones["torso"], 0)
	_make("torso_side", bones["torso"], 0)
	_make("torso_back", bones["torso"], 0)

	var head_bone: Node = bones["head"]
	sprites["head_front"] = _make_part("head_front", head_bone, 2)
	sprites["head_side"] = _make_part("head_side", head_bone, 2)
	sprites["head_back"] = _make_part("head_back", head_bone, 2)
	for f in ["face_open", "face_blink", "face_focus", "face_happy", "face_worried"]:
		sprites[f] = _make_part(f, head_bone, 3)
	for f2 in ["face_side_open", "face_side_blink", "face_side_happy", "face_side_worried"]:
		sprites[f2] = _make_part(f2, head_bone, 3)

	# arms: uppers sit behind the coat, forearms and hands in front
	sprites["arm_l_upper"] = _make_part("arm_upper", bones["arm_l_upper"], -1)
	sprites["arm_r_upper"] = _make_part("arm_upper", bones["arm_r_upper"], -1)
	sprites["arm_l_fore"] = _make_part("arm_fore", bones["arm_l_fore"], 2)
	sprites["arm_r_fore"] = _make_part("arm_fore", bones["arm_r_fore"], 2)
	sprites["hand_l"] = _make_part("hand", bones["hand_l"], 3)
	sprites["hand_r"] = _make_part("hand", bones["hand_r"], 3)
	sprites["hand_thumb"] = _make_part("hand_thumb", bones["hand_r"], 4)
	sprites["clipboard"] = _make_part("clipboard", bones["hand_l"], 4)
	sprites["clipboard"].position = Vector2(-2, 6)
	sprites["clipboard"].rotation = -0.12

	anim = AnimationPlayer.new()
	anim.name = "Anim"
	anim.root_node = NodePath("../Visual")
	add_child(anim)
	var lib := AnimationLibrary.new()
	_build_animations(lib)
	anim.add_animation_library("", lib)
	anim.animation_finished.connect(_on_anim_finished)

	set_view("front")
	set_expression("open")
	play("idle")


func _add_bone(bone_name: String, parent: Node, pos: Vector2) -> void:
	var b := Bone2D.new()
	b.name = bone_name
	b.position = pos
	parent.add_child(b)
	b.rest = Transform2D(0.0, pos)
	bones[bone_name] = b


func _make(part_name: String, bone: Node, z: int) -> Sprite2D:
	var s := _make_part(part_name, bone, z)
	sprites[part_name] = s
	return s


func _make_part(part_name: String, bone: Node, z: int) -> Sprite2D:
	var s := Sprite2D.new()
	s.name = part_name + ("_sprite" if sprites.has(part_name) or part_name == "hand" else "")
	var info: Dictionary = meta.get(part_name, {"w": 100, "h": 100, "pivot": [50, 50]})
	s.texture = load(ART + "nurse_" + part_name + ".png")
	s.centered = false
	s.offset = -Vector2(float(info["pivot"][0]), float(info["pivot"][1]))
	s.position = Vector2.ZERO
	s.z_index = z
	bone.add_child(s)
	return s


# ── Animation library ──────────────────────────────────────────────────────
func _add_anim(lib: AnimationLibrary, anim_name: String, length: float, loop: bool, tracks: Array) -> void:
	var a := Animation.new()
	a.length = length
	a.loop_mode = Animation.LOOP_LINEAR if loop else Animation.LOOP_NONE
	for tr in tracks:
		var idx: int = a.add_track(Animation.TYPE_VALUE)
		a.track_set_path(idx, tr[0])
		var i := 1
		while i + 1 < tr.size():
			a.track_insert_key(idx, float(tr[i]), tr[i + 1])
			i += 2
		a.value_track_set_update_mode(idx, Animation.UPDATE_CONTINUOUS)
	lib.add_animation(anim_name, a)


func _build_animations(lib: AnimationLibrary) -> void:

	# Idle: breathing, clipboard at her side, free hand on her hip.
	_add_anim(lib, "idle", 3.4, true, [
		[P["hip"], 0.0, Vector2(0, -94), 1.7, Vector2(0, -95.4), 3.4, Vector2(0, -94)],
		[P["torso"], 0.0, 0.0, 1.7, 0.028, 3.4, 0.0],
		[P["head"], 0.0, 0.0, 1.1, -0.035, 2.3, 0.02, 3.4, 0.0],
		[P["alu"], 0.0, 0.2, 1.7, 0.24, 3.4, 0.2],
		[P["alf"], 0.0, -0.56, 1.7, -0.62, 3.4, -0.56],
		[P["hl"], 0.0, 0.18, 1.7, 0.24, 3.4, 0.18],
		[P["aru"], 0.0, -0.56, 1.7, -0.52, 3.4, -0.56],
		[P["arf"], 0.0, 1.72, 1.7, 1.78, 3.4, 1.72],
		[P["hr"], 0.0, -0.35, 3.4, -0.35],
		[P["llu"], 0.0, 0.015, 3.4, 0.015],
		[P["rlu"], 0.0, -0.015, 3.4, -0.015],
		[P["lll"], 0.0, 0.0, 3.4, 0.0],
		[P["rll"], 0.0, 0.0, 3.4, 0.0],
		[P["shl"], 0.0, 0.0, 3.4, 0.0],
		[P["shr"], 0.0, 0.0, 3.4, 0.0],
	])

	# Horizontal walk cycle (side view). Art faces left; Visual flips for right.
	_add_anim(lib, "walk_h", 0.56, true, [
		[P["hip"], 0.0, Vector2(0, -94), 0.14, Vector2(0, -97.2), 0.28, Vector2(0, -94), 0.42, Vector2(0, -97.2), 0.56, Vector2(0, -94)],
		[P["torso"], 0.0, -0.07, 0.28, -0.095, 0.56, -0.07],
		[P["head"], 0.0, 0.035, 0.28, 0.07, 0.56, 0.035],
		[P["llu"], 0.0, 0.5, 0.14, 0.12, 0.28, -0.42, 0.42, -0.05, 0.56, 0.5],
		[P["lll"], 0.0, 0.05, 0.14, 0.14, 0.28, 0.6, 0.42, 0.85, 0.56, 0.05],
		[P["shl"], 0.0, -0.1, 0.28, 0.14, 0.56, -0.1],
		[P["rlu"], 0.0, -0.42, 0.14, -0.05, 0.28, 0.5, 0.42, 0.12, 0.56, -0.42],
		[P["rll"], 0.0, 0.6, 0.14, 0.85, 0.28, 0.05, 0.42, 0.14, 0.56, 0.6],
		[P["shr"], 0.0, 0.14, 0.28, -0.1, 0.56, 0.14],
		[P["alu"], 0.0, 0.4, 0.28, 0.06, 0.56, 0.4],
		[P["alf"], 0.0, -0.64, 0.28, -0.5, 0.56, -0.64],
		[P["hl"], 0.0, 0.2, 0.56, 0.2],
		[P["aru"], 0.0, -0.9, 0.28, -0.22, 0.56, -0.9],
		[P["arf"], 0.0, 1.02, 0.28, 1.32, 0.56, 1.02],
		[P["hr"], 0.0, -0.1, 0.56, -0.1],
	])

	# Vertical walk cycle (front or back view).
	_add_anim(lib, "walk_v", 0.56, true, [
		[P["hip"], 0.0, Vector2(0, -94), 0.14, Vector2(0, -97.2), 0.28, Vector2(0, -94), 0.42, Vector2(0, -97.2), 0.56, Vector2(0, -94)],
		[P["torso"], 0.0, 0.035, 0.28, -0.035, 0.56, 0.035],
		[P["head"], 0.0, -0.025, 0.28, 0.025, 0.56, -0.025],
		[P["llu"], 0.0, 0.32, 0.14, 0.06, 0.28, -0.28, 0.42, -0.04, 0.56, 0.32],
		[P["lll"], 0.0, 0.05, 0.28, 0.55, 0.56, 0.05],
		[P["shl"], 0.0, 0.0, 0.56, 0.0],
		[P["rlu"], 0.0, -0.28, 0.14, -0.04, 0.28, 0.32, 0.42, 0.06, 0.56, -0.28],
		[P["rll"], 0.0, 0.55, 0.28, 0.05, 0.56, 0.55],
		[P["shr"], 0.0, 0.0, 0.56, 0.0],
		[P["alu"], 0.0, -0.02, 0.28, 0.36, 0.56, -0.02],
		[P["alf"], 0.0, -0.62, 0.56, -0.62],
		[P["hl"], 0.0, 0.2, 0.56, 0.2],
		[P["aru"], 0.0, -0.85, 0.28, -0.3, 0.56, -0.85],
		[P["arf"], 0.0, 1.55, 0.28, 1.15, 0.56, 1.55],
		[P["hr"], 0.0, -0.2, 0.56, -0.2],
	])

	# Turn: a quick weight shift.
	_add_anim(lib, "turn", 0.2, false, [
		[P["hip"], 0.0, Vector2(0, -94), 0.1, Vector2(0, -96), 0.2, Vector2(0, -94)],
		[P["torso"], 0.0, 0.0, 0.1, 0.12, 0.2, 0.0],
		[P["head"], 0.0, 0.0, 0.1, -0.1, 0.2, 0.0],
		[P["alu"], 0.0, 0.2, 0.2, 0.2],
		[P["alf"], 0.0, -0.56, 0.2, -0.56],
		[P["hl"], 0.0, 0.18, 0.2, 0.18],
		[P["aru"], 0.0, -0.56, 0.2, -0.56],
		[P["arf"], 0.0, 1.72, 0.2, 1.72],
		[P["hr"], 0.0, -0.35, 0.2, -0.35],
		[P["llu"], 0.0, 0.0, 0.2, 0.0],
		[P["rlu"], 0.0, 0.0, 0.2, 0.0],
		[P["lll"], 0.0, 0.0, 0.2, 0.0],
		[P["rll"], 0.0, 0.0, 0.2, 0.0],
		[P["shl"], 0.0, 0.0, 0.2, 0.0],
		[P["shr"], 0.0, 0.0, 0.2, 0.0],
	])

	# Settle beside the bed: a soft crouch before treatment.
	_add_anim(lib, "settle", 0.3, false, [
		[P["hip"], 0.0, Vector2(0, -94), 0.12, Vector2(0, -88.5), 0.3, Vector2(0, -95)],
		[P["torso"], 0.0, -0.06, 0.12, -0.17, 0.3, -0.12],
		[P["head"], 0.0, 0.04, 0.12, 0.15, 0.3, 0.1],
		[P["alu"], 0.0, 0.2, 0.3, 0.36],
		[P["alf"], 0.0, -0.56, 0.3, -0.96],
		[P["hl"], 0.0, 0.18, 0.3, 0.1],
		[P["aru"], 0.0, -0.56, 0.12, 0.2, 0.3, 1.05],
		[P["arf"], 0.0, 1.72, 0.12, 1.2, 0.3, -0.42],
		[P["hr"], 0.0, -0.35, 0.3, 0.15],
		[P["llu"], 0.0, 0.0, 0.3, 0.0],
		[P["rlu"], 0.0, 0.0, 0.3, 0.0],
		[P["lll"], 0.0, 0.0, 0.3, 0.0],
		[P["rll"], 0.0, 0.0, 0.3, 0.0],
		[P["shl"], 0.0, 0.0, 0.3, 0.0],
		[P["shr"], 0.0, 0.0, 0.3, 0.0],
	])

	# Settle from the far side of the bed (back view).
	_add_anim(lib, "settle_up", 0.3, false, [
		[P["hip"], 0.0, Vector2(0, -94), 0.12, Vector2(0, -90), 0.3, Vector2(0, -94.5)],
		[P["torso"], 0.0, 0.0, 0.12, 0.14, 0.3, 0.03],
		[P["head"], 0.0, 0.0, 0.12, -0.1, 0.3, -0.04],
		[P["alu"], 0.0, 0.2, 0.3, 0.46],
		[P["alf"], 0.0, -0.56, 0.3, -0.72],
		[P["hl"], 0.0, 0.18, 0.3, 0.1],
		[P["aru"], 0.0, -0.56, 0.12, -1.3, 0.3, -2.55],
		[P["arf"], 0.0, 1.72, 0.12, 1.0, 0.3, 0.46],
		[P["hr"], 0.0, -0.35, 0.3, 0.1],
		[P["llu"], 0.0, 0.0, 0.3, 0.0],
		[P["rlu"], 0.0, 0.0, 0.3, 0.0],
		[P["lll"], 0.0, 0.0, 0.3, 0.0],
		[P["rll"], 0.0, 0.0, 0.3, 0.0],
		[P["shl"], 0.0, 0.0, 0.3, 0.0],
		[P["shr"], 0.0, 0.0, 0.3, 0.0],
	])

	# Treat (side view, facing left): focused bedside care with gentle hand work.
	_add_anim(lib, "treat", 2.6, true, [
		[P["hip"], 0.0, Vector2(0, -94), 1.3, Vector2(0, -95.6), 2.6, Vector2(0, -94)],
		[P["torso"], 0.0, -0.17, 1.3, -0.2, 2.6, -0.17],
		[P["head"], 0.0, 0.16, 1.3, 0.2, 2.6, 0.16],
		[P["alu"], 0.0, 0.36, 1.3, 0.42, 2.6, 0.36],
		[P["alf"], 0.0, -0.98, 1.3, -1.06, 2.6, -0.98],
		[P["hl"], 0.0, 0.1, 2.6, 0.1],
		[P["aru"], 0.0, 1.05, 0.65, 1.28, 1.3, 1.02, 1.95, 1.26, 2.6, 1.05],
		[P["arf"], 0.0, -0.42, 0.65, -0.18, 1.3, -0.44, 1.95, -0.2, 2.6, -0.42],
		[P["hr"], 0.0, 0.15, 0.65, -0.12, 1.3, 0.15, 1.95, -0.12, 2.6, 0.15],
		[P["llu"], 0.0, 0.0, 2.6, 0.0],
		[P["rlu"], 0.0, 0.0, 2.6, 0.0],
		[P["lll"], 0.0, 0.0, 2.6, 0.0],
		[P["rll"], 0.0, 0.0, 2.6, 0.0],
		[P["shl"], 0.0, 0.0, 2.6, 0.0],
		[P["shr"], 0.0, 0.0, 2.6, 0.0],
	])

	# Treat from the far side of the bed (back view): leaning over, arms working.
	_add_anim(lib, "treat_up", 2.6, true, [
		[P["hip"], 0.0, Vector2(0, -94), 1.3, Vector2(0, -95.4), 2.6, Vector2(0, -94)],
		[P["torso"], 0.0, 0.02, 0.65, 0.08, 1.3, 0.02, 1.95, 0.08, 2.6, 0.02],
		[P["head"], 0.0, -0.04, 1.3, -0.09, 2.6, -0.04],
		[P["alu"], 0.0, 0.46, 1.3, 0.54, 2.6, 0.46],
		[P["alf"], 0.0, -0.72, 1.3, -0.82, 2.6, -0.72],
		[P["hl"], 0.0, 0.1, 2.6, 0.1],
		[P["aru"], 0.0, -2.55, 0.65, -2.8, 1.3, -2.5, 1.95, -2.78, 2.6, -2.55],
		[P["arf"], 0.0, 0.46, 0.65, 0.2, 1.3, 0.48, 1.95, 0.22, 2.6, 0.46],
		[P["hr"], 0.0, 0.1, 0.65, -0.12, 1.3, 0.1, 1.95, -0.12, 2.6, 0.1],
		[P["llu"], 0.0, 0.0, 2.6, 0.0],
		[P["rlu"], 0.0, 0.0, 2.6, 0.0],
		[P["lll"], 0.0, 0.0, 2.6, 0.0],
		[P["rll"], 0.0, 0.0, 2.6, 0.0],
		[P["shl"], 0.0, 0.0, 2.6, 0.0],
		[P["shr"], 0.0, 0.0, 2.6, 0.0],
	])

	# Thumbs-up celebration (front view).
	_add_anim(lib, "thumbs_up", 1.0, false, [
		[P["hip"], 0.0, Vector2(0, -94), 0.25, Vector2(0, -99.5), 0.5, Vector2(0, -94), 0.75, Vector2(0, -96.5), 1.0, Vector2(0, -94)],
		[P["torso"], 0.0, 0.0, 0.25, -0.07, 0.5, 0.0, 0.75, -0.04, 1.0, 0.0],
		[P["head"], 0.0, 0.0, 0.3, -0.1, 0.6, 0.05, 1.0, 0.0],
		[P["alu"], 0.0, 0.2, 0.25, 0.32, 0.5, 0.2, 1.0, 0.2],
		[P["alf"], 0.0, -0.56, 0.25, -0.7, 0.5, -0.56, 1.0, -0.56],
		[P["hl"], 0.0, 0.18, 1.0, 0.18],
		[P["aru"], 0.0, -0.56, 0.25, -2.55, 0.7, -2.62, 1.0, -0.56],
		[P["arf"], 0.0, 1.72, 0.25, -0.25, 0.7, -0.12, 1.0, 1.72],
		[P["hr"], 0.0, -0.35, 0.25, 0.1, 0.7, 0.1, 1.0, -0.35],
		[P["llu"], 0.0, 0.0, 1.0, 0.0],
		[P["rlu"], 0.0, 0.0, 1.0, 0.0],
		[P["lll"], 0.0, 0.0, 1.0, 0.0],
		[P["rll"], 0.0, 0.0, 1.0, 0.0],
		[P["shl"], 0.0, 0.0, 1.0, 0.0],
		[P["shr"], 0.0, 0.0, 1.0, 0.0],
	])

	# Happy: a small, warm bounce.
	_add_anim(lib, "happy", 1.2, true, [
		[P["hip"], 0.0, Vector2(0, -94), 0.3, Vector2(0, -97), 0.6, Vector2(0, -94), 0.9, Vector2(0, -97), 1.2, Vector2(0, -94)],
		[P["torso"], 0.0, 0.02, 0.3, -0.03, 0.6, 0.02, 0.9, -0.03, 1.2, 0.02],
		[P["head"], 0.0, 0.03, 0.3, -0.05, 0.6, 0.03, 0.9, -0.05, 1.2, 0.03],
		[P["alu"], 0.0, 0.24, 0.3, 0.36, 0.6, 0.24, 1.2, 0.24],
		[P["alf"], 0.0, -0.58, 0.3, -0.8, 0.6, -0.58, 1.2, -0.58],
		[P["hl"], 0.0, 0.18, 0.3, 0.1, 0.6, 0.18, 1.2, 0.18],
		[P["aru"], 0.0, -0.6, 0.3, -1.35, 0.6, -0.6, 1.2, -0.6],
		[P["arf"], 0.0, 1.5, 0.3, 0.6, 0.6, 1.5, 1.2, 1.5],
		[P["hr"], 0.0, -0.2, 0.6, -0.2, 1.2, -0.2],
		[P["llu"], 0.0, 0.0, 1.2, 0.0],
		[P["rlu"], 0.0, 0.0, 1.2, 0.0],
		[P["lll"], 0.0, 0.0, 1.2, 0.0],
		[P["rll"], 0.0, 0.0, 1.2, 0.0],
		[P["shl"], 0.0, 0.0, 1.2, 0.0],
		[P["shr"], 0.0, 0.0, 1.2, 0.0],
	])

	# Concerned: a quiet head shake when a patient dies.
	_add_anim(lib, "concerned", 0.9, false, [
		[P["hip"], 0.0, Vector2(0, -94), 0.45, Vector2(0, -95.6), 0.9, Vector2(0, -94)],
		[P["torso"], 0.0, 0.0, 0.45, -0.05, 0.9, 0.0],
		[P["head"], 0.0, 0.0, 0.2, 0.15, 0.45, -0.15, 0.7, 0.08, 0.9, 0.0],
		[P["alu"], 0.0, 0.2, 0.45, 0.16, 0.9, 0.2],
		[P["alf"], 0.0, -0.56, 0.45, -0.5, 0.9, -0.56],
		[P["hl"], 0.0, 0.18, 0.9, 0.18],
		[P["aru"], 0.0, -0.56, 0.45, -0.5, 0.9, -0.56],
		[P["arf"], 0.0, 1.72, 0.45, 1.62, 0.9, 1.72],
		[P["hr"], 0.0, -0.35, 0.9, -0.35],
		[P["llu"], 0.0, 0.0, 0.9, 0.0],
		[P["rlu"], 0.0, 0.0, 0.9, 0.0],
		[P["lll"], 0.0, 0.0, 0.9, 0.0],
		[P["rll"], 0.0, 0.0, 0.9, 0.0],
		[P["shl"], 0.0, 0.0, 0.9, 0.0],
		[P["shr"], 0.0, 0.0, 0.9, 0.0],
	])


# ── Playback and performance ────────────────────────────────────────────────
func play(anim_name: String) -> void:
	if anim_name == current_anim:
		return
	if not anim.has_animation(anim_name):
		return
	current_anim = anim_name
	if anim_name != "settle" and anim_name != "settle_up":
		_pending_after_settle = ""
	# The thumb hand only shows during the thumbs-up gesture.
	var thumb: bool = anim_name == "thumbs_up"
	sprites["hand_thumb"].visible = thumb
	sprites["hand_r"].visible = not thumb
	anim.play(anim_name)


func set_view(new_view: String) -> void:
	view = new_view
	var is_front: bool = new_view == "front"
	var is_side: bool = new_view == "side"
	var is_back: bool = new_view == "back"
	sprites["torso_front"].visible = is_front
	sprites["torso_side"].visible = is_side
	sprites["torso_back"].visible = is_back
	sprites["head_front"].visible = is_front
	sprites["head_side"].visible = is_side
	sprites["head_back"].visible = is_back
	for f in ["face_open", "face_blink", "face_focus", "face_happy", "face_worried"]:
		sprites[f].visible = is_front
	for f2 in ["face_side_open", "face_side_blink", "face_side_happy", "face_side_worried"]:
		sprites[f2].visible = is_side
	# Arms: the right arm hides behind the body in side view; both show in back view.
	sprites["arm_l_upper"].z_index = -1 if not is_back else 2
	sprites["arm_r_upper"].z_index = -1
	sprites["arm_l_fore"].z_index = 2
	sprites["arm_r_fore"].z_index = 2
	sprites["hand_l"].z_index = 3
	sprites["hand_r"].z_index = 3
	sprites["hand_thumb"].z_index = 4
	sprites["clipboard"].visible = not is_back
	sprites["clipboard"].z_index = 4
	# Shoes follow the view.
	var shoe_tex: String = "shoe_side" if is_side else "shoe_front"
	sprites["shoe_l"].texture = load(ART + "nurse_" + shoe_tex + ".png")
	sprites["shoe_r"].texture = load(ART + "nurse_" + shoe_tex + ".png")
	if is_side:
		var info: Dictionary = meta.get(shoe_tex, {"pivot": [17, 5]})
		sprites["shoe_l"].offset = -Vector2(float(info["pivot"][0]), float(info["pivot"][1]))
		sprites["shoe_r"].offset = -Vector2(float(info["pivot"][0]), float(info["pivot"][1]))
	else:
		var info2: Dictionary = meta.get("shoe_front", {"pivot": [17, 5]})
		sprites["shoe_l"].offset = -Vector2(float(info2["pivot"][0]), float(info2["pivot"][1]))
		sprites["shoe_r"].offset = -Vector2(float(info2["pivot"][0]), float(info2["pivot"][1]))
	_refresh_faces()


func set_facing(dir: int) -> void:
	facing = -1 if dir > 0 else 1
	visual.scale = Vector2(ART_SCALE * facing, ART_SCALE)


func set_expression(expr: String) -> void:
	base_expression = expr
	expression = expr
	_refresh_faces()


func _refresh_faces() -> void:
	var is_front: bool = view == "front"
	var is_side: bool = view == "side"
	var suffixes := ["open", "blink", "focus", "happy", "worried"]
	for suf in suffixes:
		if sprites.has("face_" + suf):
			sprites["face_" + suf].visible = is_front and (expression == suf or (expression == "blink" and suf == "blink"))
		if sprites.has("face_side_" + suf):
			var side_expr: String = expression
			if side_expr == "focus":
				side_expr = "open"
			sprites["face_side_" + suf].visible = is_side and side_expr == suf


func _on_anim_finished(finished_name: String) -> void:
	if finished_name == "settle" or finished_name == "settle_up":
		if _pending_after_settle != "":
			var target := _pending_after_settle
			_pending_after_settle = ""
			current_anim = ""
			play(target)


## Per-frame blink handling (does not run while the rig is frozen).
func tick(delta: float) -> void:
	if _blink_left > 0.0:
		_blink_left -= delta
		if _blink_left <= 0.0:
			expression = base_expression
			_refresh_faces()
		return
	_blink_timer -= delta
	if _blink_timer <= 0.0:
		_blink_timer = randf_range(2.4, 4.6)
		if view != "back" and base_expression == "open":
			expression = "blink"
			_refresh_faces()
			_blink_left = 0.13


## Choose and play the animation that matches the simulation state.
func perform(mode: String, dir: Vector2 = Vector2.ZERO) -> void:
	match mode:
		"walk":
			if absf(dir.x) >= 0.2 and absf(dir.x) >= absf(dir.y) * 0.6:
				set_view("side")
				set_facing(1 if dir.x < 0.0 else -1)
				set_expression("open")
				play("walk_h")
			elif dir.y > 0.0:
				set_view("front")
				set_facing(1)
				set_expression("open")
				play("walk_v")
			elif dir.y < 0.0:
				set_view("back")
				set_facing(1)
				play("walk_v")
		"treat_left":
			if current_anim == "treat" or current_anim == "settle":
				return
			set_view("side")
			set_facing(1)
			set_expression("focus")
			_pending_after_settle = "treat"
			play("settle")
		"treat_up":
			if current_anim == "treat_up" or current_anim == "settle_up":
				return
			set_view("back")
			set_facing(1)
			_pending_after_settle = "treat_up"
			play("settle_up")
		"thumbs_up":
			set_view("front")
			set_facing(1)
			set_expression("happy")
			play("thumbs_up")
		"happy":
			set_view("front")
			set_facing(1)
			set_expression("happy")
			play("happy")
		"concerned":
			set_view("front")
			set_facing(1)
			set_expression("worried")
			play("concerned")
		"idle":
			if view != "front" or current_anim in ["walk_h", "walk_v", "treat", "treat_up", "settle", "thumbs_up", "concerned"]:
				set_view("front")
				set_facing(1)
				set_expression("open")
				play("idle")
			elif current_anim != "idle":
				set_expression("open")
				play("idle")
		_:
			play("idle")
