extends Control
## In-shift HUD: shift chip, shared countdown clock, pause and sound buttons,
## contextual hint bar and the alert toast for deaths and timeout messages.

signal pause_pressed
signal sound_pressed

var _shift_chip: Label
var _shift_panel: PanelContainer
var _clock_label: Label
var _clock_panel: PanelContainer
var _clock_caption: Label
var _pause_btn: Button
var _sound_btn: Button
var _hint_panel: PanelContainer
var _hint_label: Label
var _toast: PanelContainer
var _toast_label: Label
var _toast_icon: TextureRect
var _toast_tween: Tween
var _hint_override := ""
var _hint_override_left := 0.0
var _last_clock_text := ""


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build()


func _build() -> void:
	# ── top-left: shift chip + clock ───────────────────────────────────────
	var left := HBoxContainer.new()
	left.position = Vector2(18, 14)
	left.add_theme_constant_override("separation", 10)
	left.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(left)

	_shift_panel = PanelContainer.new()
	_shift_panel.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_shift_panel.add_theme_stylebox_override("panel", UiStyle.panel_style(UiStyle.PAPER, UiStyle.INK, 18, 3, 8, 7))
	left.add_child(_shift_panel)
	_shift_chip = UiStyle.make_label("Shift 1 of 3", 20, UiStyle.INK, true, 600)
	_shift_panel.add_child(_shift_chip)

	_clock_panel = PanelContainer.new()
	_clock_panel.add_theme_stylebox_override("panel", UiStyle.panel_style(UiStyle.PAPER, UiStyle.INK, 20, 3.5, 11, 9))
	left.add_child(_clock_panel)
	var clock_col := VBoxContainer.new()
	clock_col.add_theme_constant_override("separation", -6)
	_clock_panel.add_child(clock_col)
	_clock_caption = UiStyle.make_label("SHIFT CLOCK", 12, UiStyle.INK_SOFT, true, 600)
	_clock_caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	clock_col.add_child(_clock_caption)
	_clock_label = UiStyle.make_label("0:59", 40, UiStyle.INK, true, 600)
	_clock_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_clock_label.custom_minimum_size = Vector2(112, 0)
	clock_col.add_child(_clock_label)

	# ── top-right: pause + sound ───────────────────────────────────────────
	var right := HBoxContainer.new()
	right.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	right.offset_left = -146
	right.offset_top = 16
	right.offset_right = -18
	right.offset_bottom = 72
	right.alignment = BoxContainer.ALIGNMENT_END
	right.add_theme_constant_override("separation", 10)
	add_child(right)

	_sound_btn = _round_button("res://assets/art/icon_sound.png", "Sound and accessibility")
	_sound_btn.name = "HudSoundButton"
	_sound_btn.pressed.connect(func(): sound_pressed.emit())
	right.add_child(_sound_btn)

	_pause_btn = _round_button("res://assets/art/icon_pause.png", "Pause (Esc)")
	_pause_btn.name = "PauseButton"
	_pause_btn.pressed.connect(func(): pause_pressed.emit())
	right.add_child(_pause_btn)

	# ── alert toast (deaths / timeout copy) ────────────────────────────────
	_toast = PanelContainer.new()
	_toast.visible = false
	_toast.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_toast.add_theme_stylebox_override("panel", UiStyle.panel_style(Color("#33243f"), UiStyle.GOLD, 20, 3, 14, 12))
	_toast.position = Vector2(340, 92)
	_toast.custom_minimum_size = Vector2(600, 0)
	add_child(_toast)
	var trow := HBoxContainer.new()
	trow.add_theme_constant_override("separation", 12)
	trow.alignment = BoxContainer.ALIGNMENT_CENTER
	trow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_toast.add_child(trow)
	_toast_icon = TextureRect.new()
	_toast_icon.texture = load("res://assets/art/badge_rest.png")
	_toast_icon.custom_minimum_size = Vector2(42, 42)
	_toast_icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_toast_icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_toast_icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	trow.add_child(_toast_icon)
	_toast_label = UiStyle.make_label("", 22, UiStyle.PAPER, true, 500)
	_toast_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	trow.add_child(_toast_label)

	# ── bottom hint bar ────────────────────────────────────────────────────
	var hint_wrap := CenterContainer.new()
	hint_wrap.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	hint_wrap.offset_top = -70
	hint_wrap.offset_bottom = -16
	hint_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hint_wrap)
	_hint_panel = PanelContainer.new()
	_hint_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var hsb := UiStyle.flat_style(Color(UiStyle.PAPER, 0.95), 18, UiStyle.INK, 3)
	hsb.content_margin_left = 22
	hsb.content_margin_right = 22
	hsb.content_margin_top = 7
	hsb.content_margin_bottom = 9
	hsb.shadow_color = Color(0.12, 0.07, 0.16, 0.25)
	hsb.shadow_size = 8
	hsb.shadow_offset = Vector2(0, 3)
	_hint_panel.add_theme_stylebox_override("panel", hsb)
	hint_wrap.add_child(_hint_panel)
	_hint_label = UiStyle.make_label("", 19, UiStyle.INK, false, 700)
	_hint_panel.add_child(_hint_label)


func _round_button(icon_path: String, tip: String) -> Button:
	var b := Button.new()
	b.custom_minimum_size = Vector2(54, 54)
	b.icon = load(icon_path)
	b.expand_icon = true
	b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	b.tooltip_text = tip
	b.focus_mode = Control.FOCUS_ALL
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	UiStyle.style_button(b, "ghost", 20)
	b.add_theme_constant_override("icon_max_width", 26)
	b.add_theme_stylebox_override("normal", _circle_style(UiStyle.PAPER, "normal"))
	b.add_theme_stylebox_override("hover", _circle_style(UiStyle.PAPER.lightened(0.2), "hover"))
	b.add_theme_stylebox_override("pressed", _circle_style(UiStyle.PAPER.darkened(0.08), "pressed"))
	b.add_theme_stylebox_override("focus", _circle_style(UiStyle.PAPER.lightened(0.15), "hover"))
	return b


func _circle_style(bg: Color, state: String) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = UiStyle.INK
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(27)
	sb.shadow_color = Color("#d8c9b3")
	sb.shadow_size = 0
	sb.shadow_offset = Vector2(0, 4 if state != "pressed" else 1)
	sb.anti_aliasing = true
	return sb


func set_sound_icon(muted: bool) -> void:
	if _sound_btn != null:
		_sound_btn.icon = load("res://assets/art/icon_mute.png" if muted else "res://assets/art/icon_sound.png")


func update_state(state: Dictionary, dt: float = 0.0) -> void:
	var shift = state.get("shift", null)
	if shift == null:
		return
	var round_num: int = int(shift["round"])
	_shift_chip.text = "Shift %d of 3" % round_num
	var clock_text: String = SimEngine.format_clock(float(shift["time_left"]))
	if clock_text != _last_clock_text:
		_last_clock_text = clock_text
		_clock_label.text = clock_text
	var low: bool = float(shift["time_left"]) <= 10.0 and state["phase"] == "active"
	_clock_label.add_theme_color_override("font_color", UiStyle.CORAL_DEEP if low else UiStyle.INK)

	# Hint bar text follows the live interaction state.
	if _hint_override_left > 0.0 and dt > 0.0:
		_hint_override_left -= dt
		if _hint_override_left <= 0.0:
			_hint_override = ""
	var hint := _hint_override
	if hint == "":
		var dest: String = str(shift["destination_bed"])
		var dest_name := ""
		if dest != "":
			for p in shift["patients"]:
				if p["bed"] == dest:
					dest_name = CastData.get_patient(p["id"])["name"]
		match shift["interaction"]:
			"walking":
				hint = "Walking to %s…" % dest_name
			"treating":
				hint = "Treating %s…" % dest_name
			_:
				if state["phase"] == "active":
					var left_waiting := 0
					for p in shift["patients"]:
						if p["status"] == "waiting":
							left_waiting += 1
					hint = "Choose a patient to walk to their bed." if left_waiting == 4 else ("Choose the next patient." if left_waiting > 0 else "Every bed is settled.")
				else:
					hint = ""
	_hint_label.text = hint
	_hint_panel.visible = hint != ""
	_pause_btn.disabled = state["phase"] != "active"


func flash_hint(text: String, seconds: float = 1.6) -> void:
	_hint_override = text
	_hint_override_left = seconds
	if _hint_label != null:
		_hint_label.text = text
		_hint_panel.visible = true


func show_toast(text: String, kind: String = "death") -> void:
	_toast_label.text = text
	_toast_icon.texture = load("res://assets/art/badge_rest.png")
	var border: Color = UiStyle.CORAL if kind == "death" else UiStyle.GOLD
	_toast.add_theme_stylebox_override("panel", UiStyle.panel_style(Color("#33243f"), border, 20, 3, 14, 12))
	# Fit the toast width to its text and centre it.
	var w: int = clampi(120 + text.length() * 12, 420, 760)
	_toast.custom_minimum_size = Vector2(w, 0)
	_toast.position = Vector2(640 - w / 2.0, 88)
	_toast.visible = true
	_toast.modulate = Color(1, 1, 1, 0)
	if _toast_tween != null and _toast_tween.is_valid():
		_toast_tween.kill()
	_toast_tween = create_tween()
	_toast_tween.tween_property(_toast, "modulate:a", 1.0, 0.18)
	_toast_tween.tween_interval(3.2)
	_toast_tween.tween_property(_toast, "modulate:a", 0.0, 0.35)
	_toast_tween.tween_callback(func(): _toast.visible = false)


func hide_toast() -> void:
	if _toast_tween != null and _toast_tween.is_valid():
		_toast_tween.kill()
	_toast.visible = false
	_hint_override = ""
	_hint_override_left = 0.0
