extends Control
## Blocking rotate-device prompt. Ward 4 is landscape-only; in portrait the
## whole game is covered and no input reaches the ward or menus below.

var _built := false


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build()
	visible = false


func _build() -> void:
	if _built:
		return
	_built = true
	var bg := ColorRect.new()
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.color = Color("#2c2036")
	add_child(bg)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", UiStyle.panel_style(UiStyle.PAPER, UiStyle.INK, 40, 5, 30, 30))
	panel.custom_minimum_size = Vector2(780, 0)
	center.add_child(panel)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	panel.add_child(col)
	var icon := TextureRect.new()
	icon.texture = load("res://assets/art/icon_rotate.png")
	icon.custom_minimum_size = Vector2(140, 140)
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.modulate = UiStyle.INK
	col.add_child(icon)
	var title := UiStyle.make_label("Rotate your device", 58, UiStyle.INK, true, 600)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(title)
	var body := UiStyle.make_label("Ward 4 is played in landscape.\nTurn your phone sideways to continue.", 32, UiStyle.INK_SOFT, false, 600)
	body.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(body)


func set_blocked(blocked: bool) -> void:
	visible = blocked
	if blocked:
		mouse_filter = Control.MOUSE_FILTER_STOP
