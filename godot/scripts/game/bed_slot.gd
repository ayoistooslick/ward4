class_name BedSlot
extends Node2D
## One bed in the ward: the illustrated bed layers, the patient rig between
## them, and the in-world feedback (selection outline, hover, keyboard focus,
## treatment progress, thumbs-up badge, resting badge, name tag).

const ART := "res://assets/art/"
const PATIENT_SCENE := preload("res://scenes/characters/PatientRig.tscn")

var bed_id := ""
var patient_id := ""
var is_setup := false
var patient_def: Dictionary = {}
var rig: PatientRig
var bed_back: Sprite2D
var bed_front: Sprite2D
var badge: Sprite2D
var badge_size := 48.0
var name_tag: PanelContainer
var name_label: Label

var selected := false
var hovered := false
var focused := false
var interactive := false
var treating := false
var treated := false
var dead := false
var treating_pct := 0.0

var _pulse := 0.0
var _badge_tween: Tween

var _style_selected: StyleBoxFlat
var _style_selected_glow: StyleBoxFlat
var _style_hover: StyleBoxFlat
var _style_focus: StyleBoxFlat
var _style_bar_track: StyleBoxFlat
var _style_bar_fill: StyleBoxFlat


func setup(p_bed: String, p_patient_id: String) -> void:
	bed_id = p_bed
	patient_id = p_patient_id
	patient_def = CastData.get_patient(patient_id)
	position = CastData.BED_ART_TOPLEFT[bed_id]

	bed_back = Sprite2D.new()
	bed_back.name = "BedBack"
	bed_back.texture = load(ART + "bed_back.png")
	bed_back.centered = false
	bed_back.scale = Vector2(0.5, 0.5)
	bed_back.z_index = 1
	add_child(bed_back)

	rig = PATIENT_SCENE.instantiate()
	rig.name = "Patient"
	rig.z_index = 2
	add_child(rig)
	rig.setup(patient_id)

	bed_front = Sprite2D.new()
	bed_front.name = "BedFront"
	bed_front.texture = load(ART + "bed_front.png")
	bed_front.centered = false
	bed_front.scale = Vector2(0.5, 0.5)
	bed_front.z_index = 3
	add_child(bed_front)

	# In-world overlays sit above the character layer.
	badge = Sprite2D.new()
	badge.name = "Badge"
	badge.texture = load(ART + "badge_thumbs_up.png")
	badge.scale = Vector2(0.5, 0.5)
	badge.position = _badge_anchor()
	badge.z_index = 13
	badge.visible = false
	add_child(badge)

	_build_name_tag()
	_build_styles()

	z_index = 12
	set_process(true)
	is_setup = true


func _badge_anchor() -> Vector2:
	var head: Array = rig.rig_meta.get("pivots", {}).get("head", [112, 76])
	return Vector2(float(head[0]) + 58.0, clampf(float(head[1]) - 52.0, 10.0, 80.0))


func _build_name_tag() -> void:
	name_tag = PanelContainer.new()
	name_tag.name = "NameTag"
	name_tag.position = Vector2(12, 0)
	name_tag.z_index = 13
	name_tag.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb := UiStyle.flat_style(Color(UiStyle.PAPER, 0.94), 11, UiStyle.INK, 2)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 1
	sb.content_margin_bottom = 2
	name_tag.add_theme_stylebox_override("panel", sb)
	name_label = UiStyle.make_label("%s, %d" % [patient_def["name"], int(patient_def["age"])], 15, UiStyle.INK, true, 500)
	name_tag.add_child(name_label)
	add_child(name_tag)


func _build_styles() -> void:
	_style_selected_glow = UiStyle.flat_style(Color(0, 0, 0, 0), 30, Color(UiStyle.GOLD, 0.35), 12)
	_style_selected = UiStyle.flat_style(Color(0, 0, 0, 0), 30, UiStyle.GOLD, 4)
	_style_hover = UiStyle.flat_style(Color(1, 0.98, 0.92, 0.06), 30, Color(UiStyle.PAPER, 0.85), 3)
	_style_focus = UiStyle.flat_style(Color(0, 0, 0, 0), 30, UiStyle.TEAL, 4)
	_style_bar_track = UiStyle.flat_style(UiStyle.PAPER, 9, UiStyle.INK, 2.5)
	_style_bar_fill = UiStyle.flat_style(UiStyle.GREEN, 7)


func _process(delta: float) -> void:
	if selected or treating:
		_pulse += delta
		queue_redraw()


func _draw() -> void:
	var bed_rect := Rect2(12, 10, 396, 214)
	if hovered and interactive and not dead:
		draw_style_box(_style_hover, bed_rect.grow(6))
	if focused and interactive:
		draw_style_box(_style_focus, bed_rect.grow(10))
	if selected:
		var glow := 0.75 + 0.25 * sin(_pulse * 4.2)
		_style_selected_glow.border_color = Color(UiStyle.GOLD, 0.28 * glow)
		draw_style_box(_style_selected_glow, bed_rect.grow(11))
		draw_style_box(_style_selected, bed_rect.grow(5))
	if treating:
		# Treatment progress bar floating above the patient's head.
		var bar := Rect2(118, 0, 184, 18)
		var track_rect := Rect2(bar.position.x - 4, bar.position.y - 4, bar.size.x + 8, bar.size.y + 8)
		draw_style_box(_style_bar_track, track_rect)
		var w: float = maxf(0.0, (bar.size.x - 4.0) * clampf(treating_pct, 0.0, 1.0))
		if w > 2.0:
			draw_style_box(_style_bar_fill, Rect2(bar.position.x, bar.position.y, w, bar.size.y))
		# A small cream heart pip at the end of the bar.
		var hx: float = bar.position.x + bar.size.x + 16.0
		var hy: float = bar.position.y + bar.size.y * 0.5
		draw_circle(Vector2(hx, hy), 9.0, UiStyle.GREEN, true, -1.0, true)
		draw_arc(Vector2(hx, hy), 9.0, 0.0, TAU, 24, UiStyle.INK, 2.4, true)


func set_selected(value: bool) -> void:
	selected = value
	queue_redraw()


func set_hovered(value: bool) -> void:
	if hovered == value:
		return
	hovered = value
	queue_redraw()


func set_focused(value: bool) -> void:
	if focused == value:
		return
	focused = value
	queue_redraw()


func set_interactive(value: bool) -> void:
	interactive = value
	if not value:
		hovered = false
		focused = false
	queue_redraw()


func set_treating(pct: float) -> void:
	treating = true
	treating_pct = pct
	name_tag.visible = false
	queue_redraw()


func clear_treating() -> void:
	treating = false
	treating_pct = 0.0
	name_tag.visible = true
	queue_redraw()


func show_treated(reduced_motion: bool = false) -> void:
	clear_treating()
	treated = true
	dead = false
	interactive = false
	selected = false
	hovered = false
	badge.texture = load(ART + "badge_thumbs_up.png")
	_show_badge(reduced_motion)
	rig.play_treated()


func show_dead(reduced_motion: bool = false) -> void:
	clear_treating()
	dead = true
	interactive = false
	selected = false
	hovered = false
	focused = false
	badge.texture = load(ART + "badge_rest.png")
	_show_badge(reduced_motion)
	rig.play_dead(reduced_motion)
	name_tag.modulate = Color(1, 1, 1, 0.72)


func _show_badge(reduced_motion: bool) -> void:
	badge.visible = true
	badge.position = _badge_anchor()
	if _badge_tween != null and _badge_tween.is_valid():
		_badge_tween.kill()
	if reduced_motion:
		badge.scale = Vector2(0.5, 0.5)
		return
	badge.scale = Vector2(0.1, 0.1)
	_badge_tween = create_tween()
	_badge_tween.tween_property(badge, "scale", Vector2(0.58, 0.58), 0.22).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_badge_tween.tween_property(badge, "scale", Vector2(0.5, 0.5), 0.14).set_trans(Tween.TRANS_SINE)


func hide_badge() -> void:
	badge.visible = false


## Reset the bed for a new shift or a restored session.
func reset_for(patient_id_new: String, reduced_motion: bool = false) -> void:
	patient_id = patient_id_new
	patient_def = CastData.get_patient(patient_id)
	name_label.text = "%s, %d" % [patient_def["name"], int(patient_def["age"])]
	name_tag.modulate = Color(1, 1, 1, 1)
	name_tag.visible = true
	badge.visible = false
	selected = false
	hovered = false
	focused = false
	interactive = false
	treating = false
	treated = false
	dead = false
	treating_pct = 0.0
	if _badge_tween != null and _badge_tween.is_valid():
		_badge_tween.kill()
	# Swap the patient rig art by rebuilding it for the new patient.
	rig.queue_free()
	rig = PATIENT_SCENE.instantiate()
	rig.name = "Patient"
	rig.z_index = 2
	add_child(rig)
	rig.setup(patient_id)
	badge.position = _badge_anchor()
	queue_redraw()
