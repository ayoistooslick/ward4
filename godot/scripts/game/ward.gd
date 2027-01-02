class_name Ward
extends Node2D
## The illustrated ward scene: authored environment layers, four beds with
## their patients, the rigged nurse, soft particles and a controllable camera.
## Presentation only — simulation state lives in SimEngine.

const ART := "res://assets/art/"
const BED_SCENE := preload("res://scenes/ward/BedSlot.tscn")
const NURSE_SCENE := preload("res://scenes/characters/Nurse.tscn")
const CURTAIN_SHADER := preload("res://shaders/curtain_sway.gdshader")

var camera: Camera2D
var env: Node2D
var beds_root: Node2D
var beds: Dictionary = {}
var voices: WardVoices
var nurse: NurseRig
var curtains: Sprite2D
var light: Sprite2D
var dust: CPUParticles2D
var _light_time := 0.0
var _last_light_alpha := 0.9

var frozen := true
var reduced_motion := false
var _special_anim := ""
var _special_left := 0.0
var _last_nurse_pos := Vector2.ZERO
var _walk_dir := Vector2(-1, 0)
var _current_patient_ids: Dictionary = {}
var _is_paused_by_mode := false


func _ready() -> void:
	_build_environment()
	_build_beds()
	voices = WardVoices.new()
	voices.name = "PatientVoices"
	add_child(voices)
	nurse = NURSE_SCENE.instantiate()
	nurse.name = "Nurse"
	nurse.z_index = 40
	nurse.position = CastData.HOME
	add_child(nurse)
	_last_nurse_pos = CastData.HOME
	_build_camera()
	focus_gameplay(true)


func _build_environment() -> void:
	env = Node2D.new()
	env.name = "Environment"
	add_child(env)

	var bg := Sprite2D.new()
	bg.name = "WardBackground"
	bg.texture = load(ART + "ward_bg.png")
	bg.centered = false
	bg.scale = Vector2(0.5, 0.5)
	env.add_child(bg)

	# soft floating dust in the window light
	dust = CPUParticles2D.new()
	dust.name = "DustMotes"
	dust.position = Vector2(640, 320)
	dust.amount = 26
	dust.lifetime = 10.0
	dust.preprocess = 6.0
	dust.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	dust.emission_rect_extents = Vector2(330, 230)
	dust.direction = Vector2(0.15, -1.0)
	dust.spread = 50.0
	dust.gravity = Vector2(5, -3)
	dust.initial_velocity_min = 3.0
	dust.initial_velocity_max = 11.0
	dust.scale_amount_min = 0.35
	dust.scale_amount_max = 1.1
	dust.color = Color(1.0, 0.95, 0.8, 0.5)
	var pmat := CanvasItemMaterial.new()
	pmat.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	dust.material = pmat
	dust.texture = _make_dot_texture()
	dust.z_index = 4
	env.add_child(dust)

	light = Sprite2D.new()
	light.name = "WindowLight"
	light.texture = load(ART + "ward_light.png")
	light.centered = false
	light.scale = Vector2(0.5, 0.5)
	light.modulate = Color(1, 1, 1, 0.9)
	light.z_index = 5
	env.add_child(light)

	curtains = Sprite2D.new()
	curtains.name = "Curtains"
	curtains.texture = load(ART + "ward_curtains.png")
	curtains.centered = false
	curtains.scale = Vector2(0.5, 0.5)
	curtains.z_index = 6
	var cmat := ShaderMaterial.new()
	cmat.shader = CURTAIN_SHADER
	curtains.material = cmat
	env.add_child(curtains)


func _make_dot_texture() -> ImageTexture:
	var size := 24
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y in size:
		for x in size:
			var dx: float = (x + 0.5) / size * 2.0 - 1.0
			var dy: float = (y + 0.5) / size * 2.0 - 1.0
			var d: float = clampf(1.0 - sqrt(dx * dx + dy * dy), 0.0, 1.0)
			img.set_pixel(x, y, Color(1, 1, 1, d * d))
	return ImageTexture.create_from_image(img)


func _build_beds() -> void:
	beds_root = Node2D.new()
	beds_root.name = "Beds"
	add_child(beds_root)
	for bed in CastData.BED_IDS:
		var slot: BedSlot = BED_SCENE.instantiate()
		slot.name = "Bed" + bed
		beds_root.add_child(slot)
		beds[bed] = slot


func _build_camera() -> void:
	camera = Camera2D.new()
	camera.name = "Camera"
	camera.position = Vector2(640, 360)
	camera.zoom = Vector2(1, 1)
	camera.position_smoothing_enabled = false
	add_child(camera)
	camera.make_current()


# ── Camera framing ──────────────────────────────────────────────────────────
func focus_gameplay(instant: bool = false) -> void:
	_focus_camera(Vector2(640, 360), 1.0, instant)


func focus_preshift(instant: bool = false) -> void:
	# Scale the whole ward into the left ~70% of the screen so the patient
	# form can sit beside it without covering a bed.
	_focus_camera(Vector2(909.35, 377.0), 0.695, instant)


func focus_title(instant: bool = false) -> void:
	_focus_camera(Vector2(636, 348), 1.01, instant)


func _focus_camera(pos: Vector2, zoom_v: float, instant: bool) -> void:
	if camera == null:
		return
	if instant:
		camera.position = pos
		camera.zoom = Vector2(zoom_v, zoom_v)
		return
	var tw := create_tween()
	tw.set_parallel(true)
	tw.tween_property(camera, "position", pos, 0.5).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	tw.tween_property(camera, "zoom", Vector2(zoom_v, zoom_v), 0.5).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)


# ── Freezing ────────────────────────────────────────────────────────────────
func set_frozen(freeze: bool) -> void:
	frozen = freeze
	process_mode = Node.PROCESS_MODE_DISABLED if freeze else Node.PROCESS_MODE_INHERIT
	if voices != null:
		voices.set_paused(freeze)


func _process(delta: float) -> void:
	# Slow breathing window light + dust only; character motion comes from rigs.
	_light_time += delta
	if light != null:
		light.modulate.a = 0.84 + 0.08 * sin(_light_time * 0.6)


# ── Binding simulation state to the scene ──────────────────────────────────
func bind_shift(shift: Dictionary, p_reduced_motion: bool = false) -> void:
	reduced_motion = p_reduced_motion
	_special_left = 0.0
	_special_anim = ""
	if shift == null:
		return
	for p in shift["patients"]:
		var bed_id: String = p["bed"]
		var slot: BedSlot = beds[bed_id]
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
		slot.name_tag.modulate = Color(1, 1, 1, 1)
		slot.name_tag.visible = true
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
	nurse.position = _last_nurse_pos
	nurse.perform("idle")
	if shift["interaction"] == "treating":
		_update_nurse_treat(shift["destination_bed"])
	queue_redraw_all_beds()


func queue_redraw_all_beds() -> void:
	for bed in beds.values():
		bed.queue_redraw()


func set_interactive_from_state(state: Dictionary) -> void:
	var active: bool = state.get("phase", "") == "active" and not state.get("paused", false)
	var shift = state.get("shift", null)
	if shift == null:
		for bed in beds.values():
			bed.set_interactive(false)
		return
	var idle: bool = active and shift["interaction"] == "idle" and shift["result"] == null
	for p in shift["patients"]:
		var slot: BedSlot = beds[p["bed"]]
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
	nurse.position = pos
	_last_nurse_pos = pos

	# Per-frame blink and special celebration/concerned beats.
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
				_special_anim = ""
				nurse.perform("idle")
		else:
			nurse.perform("idle")

	# Live treatment progress on the bed bars.
	for p in shift["patients"]:
		var slot: BedSlot = beds[p["bed"]]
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
					var sel_slot: BedSlot = beds[bed_id]
					if not sel_slot.dead and not sel_slot.treated:
						sel_slot.rig.play_react()
			voices.on_select(e["bed"])
		"arrive", "treat_start":
			_special_left = 0.0
			var slot: BedSlot = beds[e["bed"]]
			slot.set_selected(false)
			slot.set_interactive(false)
			slot.set_treating(0.0)
			slot.rig.play_treat()
			voices.on_treat_start(e["bed"])
			_update_nurse_treat(e["bed"])
		"treat_done":
			var slot2: BedSlot = beds[e["bed"]]
			slot2.show_treated(reduced_motion)
			_special_anim = "thumbs_up"
			_special_left = 1.02 if not reduced_motion else 0.6
			nurse.perform("thumbs_up")
			voices.on_treat_done(e["bed"])
		"death":
			var slot3: BedSlot = beds[e["bed"]]
			slot3.show_dead(reduced_motion)
			_special_anim = "concerned"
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
	return get_viewport().get_canvas_transform().affine_inverse() * screen_pos


func set_hover(bed_id: String) -> void:
	for bed in beds:
		beds[bed].set_hovered(bed == bed_id)


func set_focus(bed_id: String) -> void:
	for bed in beds:
		beds[bed].set_focused(bed == bed_id)
