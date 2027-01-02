class_name Ward3D
extends Node3D
## 3D ward presentation. Mirrors the 2D Ward public surface (bind_shift, sync,
## handle_event, on_result, focus_*, set_frozen, set_interactive_from_state,
## bed_at, mouse_to_world, set_hover, set_focus) so the controller is unchanged.

const SCALE_2D := 0.01
const BED_SCENE_SCRIPT := preload("res://scripts/game/bed_slot_3d.gd")

var camera: Camera3D
var env: Node3D
var beds_root: Node3D
var beds: Dictionary = {}
var voices: WardVoices
var nurse: NurseRig3D
var frozen := true
var reduced_motion := false
var _special_left := 0.0
var _last_nurse_pos := Vector2.ZERO
var _walk_dir := Vector2(-1, 0)
var _current_patient_ids: Dictionary = {}
var _light_time := 0.0

var _cam_offset := Vector3(0, 6, 9)
var _cam_target: Vector3 = Vector3.ZERO
var _focus_mode := "gameplay"


func _ready() -> void:
	_build_environment()
	_build_beds()
	voices = WardVoices.new()
	voices.name = "PatientVoices"
	add_child(voices)
	nurse = NurseRig3D.new()
	nurse.name = "Nurse"
	nurse.position = _to3(CastData.HOME)
	add_child(nurse)
	_build_camera()
	focus_gameplay(true)


func _build_environment() -> void:
	env = Node3D.new()
	env.name = "Environment"
	add_child(env)

	# Floor.
	var floor_mi := MeshInstance3D.new()
	var floor_mesh := PlaneMesh.new()
	floor_mesh.size = Vector2(14, 8)
	floor_mi.mesh = floor_mesh
	floor_mi.position = Vector3(0, 0, 0)
	var fmat := StandardMaterial3D.new()
	fmat.albedo_color = Color(0.78, 0.8, 0.82)
	fmat.roughness = 0.9
	floor_mi.material_override = fmat
	env.add_child(floor_mi)

	# Walls.
	_add_wall(Vector3(0, 1.5, -4), Vector3(14, 3, 0.2), Color(0.85, 0.88, 0.9))
	_add_wall(Vector3(0, 1.5, 4), Vector3(14, 3, 0.2), Color(0.85, 0.88, 0.9))
	_add_wall(Vector3(-7, 1.5, 0), Vector3(0.2, 3, 8), Color(0.85, 0.88, 0.9))
	_add_wall(Vector3(7, 1.5, 0), Vector3(0.2, 3, 8), Color(0.85, 0.88, 0.9))

	# Ceiling.
	var ceil_mi := MeshInstance3D.new()
	var ceil_mesh := PlaneMesh.new()
	ceil_mesh.size = Vector2(14, 8)
	ceil_mi.mesh = ceil_mesh
	ceil_mi.position = Vector3(0, 3, 0)
	ceil_mi.rotation.x = PI
	var cmat := StandardMaterial3D.new()
	cmat.albedo_color = Color(0.92, 0.93, 0.95)
	ceil_mi.material_override = cmat
	env.add_child(ceil_mi)

	# Window (far wall).
	var win := MeshInstance3D.new()
	var wm := BoxMesh.new()
	wm.size = Vector3(4, 1.6, 0.05)
	win.mesh = wm
	win.position = Vector3(0, 1.8, -3.9)
	var wmat := StandardMaterial3D.new()
	wmat.albedo_color = Color(0.7, 0.85, 0.95)
	wmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	wmat.albedo_color.a = 0.6
	win.material_override = wmat
	env.add_child(win)

	# A couple of cabinets.
	_add_box(Vector3(-6, 0.6, -2), Vector3(0.6, 1.2, 0.5), Color(0.7, 0.72, 0.75))
	_add_box(Vector3(6, 0.6, 2), Vector3(0.6, 1.2, 0.5), Color(0.7, 0.72, 0.75))

	# Lighting.
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-45, 30, 0)
	sun.light_energy = 1.1
	sun.shadow_enabled = true
	add_child(sun)
	var amb := OmniLight3D.new()
	amb.position = Vector3(0, 2.5, 0)
	amb.light_energy = 0.6
	amb.omni_range = 12
	add_child(amb)

	# World environment.
	var we := WorldEnvironment.new()
	var envr := Environment.new()
	envr.background_mode = Environment.BG_COLOR
	envr.background_color = Color(0.17, 0.13, 0.21)
	envr.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	envr.ambient_light_color = Color(0.6, 0.62, 0.68)
	envr.ambient_light_energy = 0.5
	we.environment = envr
	add_child(we)


func _add_wall(pos: Vector3, size: Vector3, color: Color) -> void:
	var body := StaticBody3D.new()
	body.position = pos
	var col := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	col.shape = box
	body.add_child(col)
	var mi := MeshInstance3D.new()
	var m := BoxMesh.new()
	m.size = size
	mi.mesh = m
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mi.material_override = mat
	body.add_child(mi)
	env.add_child(body)


func _add_box(pos: Vector3, size: Vector3, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var m := BoxMesh.new()
	m.size = size
	mi.mesh = m
	mi.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mi.material_override = mat
	env.add_child(mi)


func _build_beds() -> void:
	beds_root = Node3D.new()
	beds_root.name = "Beds"
	add_child(beds_root)
	for bed in CastData.BED_IDS:
		var slot: BedSlot3D = BED_SCENE_SCRIPT.new()
		slot.name = "Bed" + bed
		beds_root.add_child(slot)
		beds[bed] = slot


func _build_camera() -> void:
	camera = Camera3D.new()
	camera.name = "Camera"
	camera.position = Vector3(0, 8, 10)
	camera.fov = 60
	add_child(camera)
	camera.make_current()


func _to3(p2: Vector2) -> Vector3:
	return Vector3((p2.x - 640.0) * SCALE_2D, 0.0, (p2.y - 360.0) * SCALE_2D)


# ── Camera framing ──────────────────────────────────────────────────────────
func focus_gameplay(instant: bool = false) -> void:
	_focus_mode = "gameplay"
	_cam_offset = Vector3(0, 6, 9)


func focus_preshift(instant: bool = false) -> void:
	_focus_mode = "preshift"
	_cam_offset = Vector3(0, 9, 12)


func focus_title(instant: bool = false) -> void:
	_focus_mode = "title"
	_cam_offset = Vector3(0, 7, 11)


func _process(delta: float) -> void:
	# Camera follow.
	if nurse != null and camera != null:
		var target := nurse.position + _cam_offset
		camera.position = camera.position.lerp(target, clampf(delta * 4.0, 0.0, 1.0))
		if camera.is_inside_tree():
			camera.look_at_from_position(camera.position, nurse.position + Vector3(0, 0.8, 0), Vector3.UP)
	# Nurse tick.
	if nurse != null and not frozen:
		nurse.tick(delta)
	# Light breathe.
	_light_time += delta


# ── Freezing ────────────────────────────────────────────────────────────────
func set_frozen(freeze: bool) -> void:
	frozen = freeze
	process_mode = Node.PROCESS_MODE_DISABLED if freeze else Node.PROCESS_MODE_INHERIT
	if voices != null:
		voices.set_paused(freeze)


# ── Binding simulation state ────────────────────────────────────────────────
func bind_shift(shift: Dictionary, p_reduced_motion: bool = false) -> void:
	reduced_motion = p_reduced_motion
	_special_left = 0.0
	if shift == null:
		return
	for p in shift["patients"]:
		var bed_id: String = p["bed"]
		var slot: BedSlot3D = beds[bed_id]
		if not slot.is_setup:
			slot.setup(bed_id, p["id"])
			_current_patient_ids[bed_id] = p["id"]
		elif _current_patient_ids.get(bed_id, "") != p["id"]:
			slot.reset_for(p["id"], reduced_motion)
			_current_patient_ids[bed_id] = p["id"]
		slot.selected = false
		slot.treating = false
		slot.treated = false
		slot.dead = false
		slot.badge.visible = false
		slot.name_label.modulate = Color(1, 1, 1, 1)
		slot.name_label.visible = true
		slot.interactive = false
		slot.rig.set_desat(0.0)
		match p["status"]:
			"treating":
				slot.rig.play_treat()
				slot.set_treating(clampf(float(p["treatment_elapsed"]) / SimEngine.TREATMENT_DURATION, 0.0, 1.0))
			"treated":
				slot.show_treated(true)
			"dead":
				slot.show_dead(true)
			_:
				slot.rig.play_idle()
				slot.selected = bool(p["selected"])
	if voices != null:
		voices.bind(shift["patients"])
	var nurse_state: Dictionary = shift["nurse"]
	_last_nurse_pos = Vector2(float(nurse_state["x"]), float(nurse_state["y"]))
	nurse.position = _to3(_last_nurse_pos)
	nurse.perform("idle")
	if shift["interaction"] == "treating":
		_update_nurse_treat(shift["destination_bed"])
	queue_redraw_all_beds()


func queue_redraw_all_beds() -> void:
	pass


func set_interactive_from_state(state: Dictionary) -> void:
	var active: bool = state.get("phase", "") == "active" and not state.get("paused", false)
	var shift = state.get("shift", null)
	if shift == null:
		for bed in beds.values():
			bed.set_interactive(false)
		return
	var idle: bool = active and shift["interaction"] == "idle" and shift["result"] == null
	for p in shift["patients"]:
		var slot: BedSlot3D = beds[p["bed"]]
		slot.set_interactive(idle and p["status"] == "waiting")


func sync(state: Dictionary, delta: float) -> void:
	var shift = state.get("shift", null)
	if shift == null:
		return
	var nurse_state: Dictionary = shift["nurse"]
	var pos := Vector2(float(nurse_state["x"]), float(nurse_state["y"]))
	var moved: Vector2 = pos - _last_nurse_pos
	if moved.length() > 0.05:
		_walk_dir = moved.normalized()
	nurse.position = _to3(pos)
	_last_nurse_pos = pos

	if not frozen:
		nurse.tick(delta)

	var interaction: String = shift["interaction"]
	if interaction == "walking":
		_special_left = 0.0
		nurse.perform("walk", _walk_dir)
	elif interaction == "treating":
		_special_left = 0.0
		_update_nurse_treat(shift["destination_bed"])
	else:
		if _special_left > 0.0:
			_special_left -= delta
			if _special_left <= 0.0:
				nurse.perform("idle")
		else:
			nurse.perform("idle")

	for p in shift["patients"]:
		var slot: BedSlot3D = beds[p["bed"]]
		if p["status"] == "treating":
			slot.set_treating(clampf(float(p["treatment_elapsed"]) / SimEngine.TREATMENT_DURATION, 0.0, 1.0))
			slot.set_selected(false)
		else:
			if slot.treating and p["status"] != "treating":
				slot.clear_treating()


func _update_nurse_treat(bed_id: String) -> void:
	if bed_id == "C" or bed_id == "D":
		nurse.perform("treat_up")
	else:
		nurse.perform("treat_left")


func handle_event(e: Dictionary, state: Dictionary) -> void:
	match e["type"]:
		"select":
			for bed_id in beds:
				beds[bed_id].set_selected(bed_id == e["bed"])
				if bed_id == e["bed"]:
					var sel_slot: BedSlot3D = beds[bed_id]
					if not sel_slot.dead and not sel_slot.treated:
						sel_slot.rig.play_react()
			voices.on_select(e["bed"])
		"arrive", "treat_start":
			_special_left = 0.0
			var slot: BedSlot3D = beds[e["bed"]]
			slot.set_selected(false)
			slot.set_interactive(false)
			slot.set_treating(0.0)
			slot.rig.play_treat()
			voices.on_treat_start(e["bed"])
			_update_nurse_treat(e["bed"])
		"treat_done":
			var slot2: BedSlot3D = beds[e["bed"]]
			slot2.show_treated(reduced_motion)
			_special_left = 1.02 if not reduced_motion else 0.6
			nurse.perform("thumbs_up")
			voices.on_treat_done(e["bed"])
		"death":
			var slot3: BedSlot3D = beds[e["bed"]]
			slot3.show_dead(reduced_motion)
			_special_left = 0.9
			nurse.perform("concerned")
			voices.on_death(e["bed"])
		"shift_clear":
			pass
		"shift_loss":
			pass
		"timeout":
			pass


func on_result(outcome: String) -> void:
	_special_left = 0.0
	for bed_id in beds:
		beds[bed_id].set_interactive(false)
		beds[bed_id].set_selected(false)
		beds[bed_id].set_focused(false)
	if outcome == "clear":
		nurse.perform("happy")
	if voices != null:
		voices.on_result(outcome)


# ── Input helpers ───────────────────────────────────────────────────────────
func bed_at(world_pos: Vector2) -> String:
	for bed in CastData.BED_IDS:
		var rect: Rect2 = CastData.BED_RECTS[bed]
		if rect.has_point(world_pos):
			return bed
	return ""


func mouse_to_world(screen_pos: Vector2) -> Vector2:
	if camera == null:
		return Vector2.ZERO
	var from: Vector3 = camera.project_ray_origin(screen_pos)
	var dir: Vector3 = camera.project_ray_normal(screen_pos)
	if absf(dir.y) < 1e-6:
		return Vector2.ZERO
	var t: float = -from.y / dir.y
	var hit: Vector3 = from + dir * t
	return Vector2(hit.x / SCALE_2D + 640.0, hit.z / SCALE_2D + 360.0)


func set_hover(bed_id: String) -> void:
	for bed in beds:
		beds[bed].set_hovered(bed == bed_id)


func set_focus(bed_id: String) -> void:
	for bed in beds:
		beds[bed].set_focused(bed == bed_id)
