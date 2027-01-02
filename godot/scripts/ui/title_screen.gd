extends Control
## Title screen: illustrated ward visible behind a warm scrim, big Ward 4
## wordmark, premise, and the three entry points (Start, Controls, Sound).

signal start_pressed
signal controls_pressed
signal sound_pressed

var _built := false


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	_build()


func _build() -> void:
	if _built:
		return
	_built = true

	# Left-to-right scrim so the ward and nurse stay visible on the right.
	var scrim := TextureRect.new()
	scrim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	scrim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.34, 0.62, 0.86])
	grad.colors = PackedColorArray([
		Color(0.16, 0.10, 0.22, 0.95), Color(0.16, 0.10, 0.22, 0.88),
		Color(0.16, 0.10, 0.22, 0.46), Color(0.16, 0.10, 0.22, 0.08),
	])
	var gtex := GradientTexture2D.new()
	gtex.gradient = grad
	gtex.width = 256
	gtex.height = 8
	gtex.fill_from = Vector2(0, 0)
	gtex.fill_to = Vector2(1, 0)
	scrim.texture = gtex
	scrim.stretch_mode = TextureRect.STRETCH_SCALE
	add_child(scrim)

	# Soft warm glow behind the wordmark (radial falloff, no hard edges).
	var glow := TextureRect.new()
	glow.position = Vector2(-160, 100)
	glow.size = Vector2(940, 560)
	glow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	glow.stretch_mode = TextureRect.STRETCH_SCALE
	var glow_grad := Gradient.new()
	glow_grad.offsets = PackedFloat32Array([0.0, 0.5, 1.0])
	glow_grad.colors = PackedColorArray([
		Color(0.95, 0.78, 0.45, 0.20), Color(0.95, 0.78, 0.45, 0.09), Color(0.95, 0.78, 0.45, 0.0),
	])
	var glow_tex := GradientTexture2D.new()
	glow_tex.gradient = glow_grad
	glow_tex.width = 256
	glow_tex.height = 256
	glow_tex.fill = GradientTexture2D.FILL_RADIAL
	glow_tex.fill_from = Vector2(0.5, 0.5)
	glow_tex.fill_to = Vector2(1.0, 0.5)
	glow.texture = glow_tex
	add_child(glow)

	var col := VBoxContainer.new()
	col.position = Vector2(76, 84)
	col.size = Vector2(620, 580)
	col.add_theme_constant_override("separation", 14)
	add_child(col)

	# Premise pill
	var pill := PanelContainer.new()
	pill.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	var pill_sb := UiStyle.flat_style(Color(UiStyle.GOLD, 0.96), 16, UiStyle.INK, 3)
	pill_sb.content_margin_left = 18
	pill_sb.content_margin_right = 18
	pill_sb.content_margin_top = 5
	pill_sb.content_margin_bottom = 7
	pill.add_theme_stylebox_override("panel", pill_sb)
	var pill_lbl := UiStyle.make_label("ONE NURSE  ·  FOUR PATIENTS  ·  THREE SHIFTS", 16, UiStyle.INK, true, 600)
	pill.add_child(pill_lbl)
	col.add_child(pill)

	# Wordmark
	var title := Label.new()
	title.text = "Ward 4"
	title.add_theme_font_override("font", UiStyle.heading_font(700))
	title.add_theme_font_size_override("font_size", 128)
	title.add_theme_color_override("font_color", UiStyle.PAPER)
	title.add_theme_color_override("font_outline_color", UiStyle.INK)
	title.add_theme_constant_override("outline_size", 18)
	title.add_theme_color_override("font_shadow_color", Color(0.1, 0.05, 0.14, 0.55))
	title.add_theme_constant_override("shadow_offset_x", 0)
	title.add_theme_constant_override("shadow_offset_y", 8)
	title.add_theme_constant_override("shadow_outline_size", 18)
	col.add_child(title)

	var tag := UiStyle.make_label("Three shifts. Twelve patients. Nobody lost.", 28, Color("#ffe9b8"), true, 500)
	col.add_child(tag)

	var body := Label.new()
	body.text = "You are the only nurse on Ward 4. Read the room, choose who needs you first, and treat all four patients before the shared clock runs out. Some patients are in far more danger than they look."
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.custom_minimum_size = Vector2(540, 0)
	body.add_theme_font_override("font", UiStyle.body_font(600))
	body.add_theme_font_size_override("font_size", 21)
	body.add_theme_color_override("font_color", Color(0.98, 0.95, 0.9, 0.94))
	body.add_theme_constant_override("line_spacing", 6)
	col.add_child(body)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 6)
	col.add_child(spacer)

	var buttons := VBoxContainer.new()
	buttons.add_theme_constant_override("separation", 14)
	buttons.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	col.add_child(buttons)

	var start_btn := UiStyle.make_button("Start Shift", "primary", 32, Vector2(330, 72))
	start_btn.name = "StartButton"
	start_btn.pressed.connect(func(): start_pressed.emit())
	buttons.add_child(start_btn)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 14)
	buttons.add_child(row)
	var controls_btn := UiStyle.make_button("Controls", "secondary", 22, Vector2(158, 54))
	controls_btn.name = "ControlsButton"
	controls_btn.pressed.connect(func(): controls_pressed.emit())
	row.add_child(controls_btn)
	var sound_btn := UiStyle.make_button("Sound", "secondary", 22, Vector2(158, 54))
	sound_btn.name = "SoundButton"
	sound_btn.pressed.connect(func(): sound_pressed.emit())
	row.add_child(sound_btn)

	var foot := UiStyle.make_label("Mouse  ·  touch  ·  keyboard      Landscape screen", 16, Color(0.96, 0.93, 0.86, 0.72), false, 600)
	col.add_child(foot)

	# A subtle painted rule under the buttons.
	var rule := ColorRect.new()
	rule.position = Vector2(76, 676)
	rule.size = Vector2(520, 3)
	rule.color = Color(0.96, 0.9, 0.8, 0.22)
	rule.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(rule)


func focus_default() -> void:
	var b := get_node_or_null("") as Node
	if b != null:
		pass
	for n in find_children("StartButton", "Button", true, false):
		(n as Button).grab_focus()
		return
