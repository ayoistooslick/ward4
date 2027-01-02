extends Control
## Modal host for pause, restored/interrupted notices, controls, sound and
## accessibility, return-to-title confirmation, shift results, ending and
## restore-error dialogs. Modals are stacked so sub-panels return cleanly.

signal resume
signal restart_run
signal retry_run
signal continue_next
signal play_again
signal title_confirmed
signal restore_error_ack
signal settings_changed(settings)

var _stack: Array = []
var _backdrop: Panel
var _center: CenterContainer
var _panel: PanelContainer
var _content: VBoxContainer
var _settings: Dictionary = SaveCodec.default_settings()
var _kind := ""
var _inner_w := 560.0

const SLIDER_GRABBER := "res://assets/art/slider_grabber.png"
const PAD := 26


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false

	_backdrop = Panel.new()
	_backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_backdrop.mouse_filter = Control.MOUSE_FILTER_STOP
	var bsb := StyleBoxFlat.new()
	bsb.bg_color = Color(0.13, 0.08, 0.18, 0.62)
	_backdrop.add_theme_stylebox_override("panel", bsb)
	add_child(_backdrop)

	_center = CenterContainer.new()
	_center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_center)

	_panel = PanelContainer.new()
	_panel.add_theme_stylebox_override("panel", UiStyle.panel_style(UiStyle.PAPER, UiStyle.INK, 28, 4, 20))
	_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	_center.add_child(_panel)

	var pad := MarginContainer.new()
	pad.add_theme_constant_override("margin_left", PAD)
	pad.add_theme_constant_override("margin_right", PAD)
	pad.add_theme_constant_override("margin_top", PAD - 2)
	pad.add_theme_constant_override("margin_bottom", PAD)
	_panel.add_child(pad)

	_content = VBoxContainer.new()
	_content.add_theme_constant_override("separation", 12)
	pad.add_child(_content)


func set_settings(s: Dictionary) -> void:
	_settings = SaveCodec.sanitize_settings(s)


func is_open() -> bool:
	return not _stack.is_empty()


func top_kind() -> String:
	if _stack.is_empty():
		return ""
	return _stack[_stack.size() - 1]["kind"]


func open(kind: String, data: Dictionary = {}) -> void:
	if kind in ["controls", "sound", "confirm_title"] and not _stack.is_empty():
		_stack.append({"kind": kind, "data": data})
	else:
		_stack.clear()
		_stack.append({"kind": kind, "data": data})
	_render()


func back() -> void:
	if _stack.is_empty():
		return
	_stack.pop_back()
	if _stack.is_empty():
		close()
	else:
		_render()


func close() -> void:
	_stack.clear()
	visible = false
	_kind = ""
	if _content != null:
		for c in _content.get_children():
			c.queue_free()


func _render() -> void:
	if _stack.is_empty():
		close()
		return
	_kind = _stack[_stack.size() - 1]["kind"]
	var data: Dictionary = _stack[_stack.size() - 1]["data"]
	visible = true
	for c in _content.get_children():
		_content.remove_child(c)
		c.queue_free()
	_content.add_theme_constant_override("separation", 12)
	match _kind:
		"pause":
			_build_pause(data, "Paused", str(data.get("note", "The ward is frozen. Resume when you are ready.")))
		"restored":
			_build_pause(data, "Session Restored", "Your shift was saved and restored exactly where you left it. Press Resume to continue.")
		"interrupted":
			_build_pause(data, "Paused", "Ward 4 paused while you were away. Your progress is saved.")
		"controls":
			_build_controls()
		"sound":
			_build_sound()
		"confirm_title":
			_build_confirm_title()
		"result":
			_build_result(data)
		"ending":
			_build_ending(data)
		"restore_error":
			_build_restore_error(data)


func _set_width(w: float) -> void:
	_panel.custom_minimum_size = Vector2(w, 0)
	_inner_w = w - PAD * 2.0


func _heading(text: String, color: Color = UiStyle.INK, size: int = 44) -> Label:
	var l := UiStyle.make_label(text, size, color, true, 600)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return l


func _body(text: String, size: int = 21, color: Color = UiStyle.INK_SOFT, align: int = HORIZONTAL_ALIGNMENT_CENTER) -> Label:
	var l := Label.new()
	l.text = text
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.horizontal_alignment = align
	l.add_theme_font_override("font", UiStyle.body_font(600))
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.add_theme_constant_override("line_spacing", 4)
	l.custom_minimum_size = Vector2(_inner_w, 0)
	return l


func _spacer(h: int = 4) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(0, h)
	return c


func _wide_button(text: String, kind: String, size: int = 25, height: int = 56) -> Button:
	var b := UiStyle.make_button(text, kind, size, Vector2(0, height))
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return b


# ── Pause / restored / interrupted ──────────────────────────────────────────
func _build_pause(data: Dictionary, title_text: String, note: String) -> void:
	_set_width(520)
	_content.add_child(_heading(title_text))
	_content.add_child(_body(note))
	_content.add_child(_spacer(4))

	var resume_btn := _wide_button("Resume", "primary", 28, 64)
	resume_btn.name = "ResumeButton"
	resume_btn.pressed.connect(func(): resume.emit())
	_content.add_child(resume_btn)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	_content.add_child(row)
	var sound_btn := _wide_button("Sound", "secondary", 21, 50)
	sound_btn.pressed.connect(func(): open("sound"))
	row.add_child(sound_btn)
	var controls_btn := _wide_button("Controls", "secondary", 21, 50)
	controls_btn.pressed.connect(func(): open("controls"))
	row.add_child(controls_btn)

	var restart_btn := _wide_button("Restart Run", "coral", 23, 52)
	restart_btn.name = "RestartRunButton"
	restart_btn.pressed.connect(func(): restart_run.emit())
	_content.add_child(restart_btn)

	var title_btn := _wide_button("Return to Title", "secondary", 22, 50)
	title_btn.name = "PauseTitleButton"
	title_btn.pressed.connect(func(): open("confirm_title"))
	_content.add_child(title_btn)

	var note_lbl := _body("Restart Run resets the run to Shift 1 with the same patients in the same beds.", 15, UiStyle.INK_SOFT)
	_content.add_child(note_lbl)
	if data.has("focus") and data["focus"] == "restart":
		restart_btn.grab_focus()
	else:
		resume_btn.call_deferred("grab_focus")


# ── Controls ────────────────────────────────────────────────────────────────
func _build_controls() -> void:
	_set_width(640)
	_content.add_child(_heading("Controls", UiStyle.INK, 40))
	var rows := [
		["Click / Tap", "Select a patient or their bed"],
		["A  B  C  D", "Select that bed directly"],
		["1  2  3  4", "Select that bed directly"],
		["Tab / Shift+Tab", "Move between waiting patients"],
		["Enter / Space", "Select the focused patient"],
		["Esc", "Pause or resume, or close this menu"],
	]
	for r in rows:
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 14)
		var chip := PanelContainer.new()
		chip.custom_minimum_size = Vector2(170, 40)
		var sb := UiStyle.flat_style(UiStyle.CREAM, 12, UiStyle.INK, 2.4)
		sb.content_margin_left = 10
		sb.content_margin_right = 10
		chip.add_theme_stylebox_override("panel", sb)
		var kl := UiStyle.make_label(r[0], 18, UiStyle.INK, true, 600)
		kl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		kl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		chip.add_child(kl)
		h.add_child(chip)
		var dl := UiStyle.make_label(r[1], 19, UiStyle.INK_SOFT, false, 600)
		dl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		dl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		h.add_child(dl)
		_content.add_child(h)
	_content.add_child(_spacer(2))
	var note := _body("Treatment lasts 8 seconds and cannot be cancelled. Other selections are ignored while the nurse walks or treats.", 16, UiStyle.INK_SOFT)
	_content.add_child(note)
	var close_btn := _wide_button("Back", "primary", 24, 54)
	close_btn.name = "ControlsCloseButton"
	close_btn.pressed.connect(_on_back_pressed)
	_content.add_child(close_btn)
	close_btn.call_deferred("grab_focus")


func _on_back_pressed() -> void:
	if _stack.size() > 1:
		back()
	else:
		close()


# ── Sound & accessibility ───────────────────────────────────────────────────
func _slider_row(label: String, key: String, value: float) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	var lbl := UiStyle.make_label(label, 21, UiStyle.INK, true, 500)
	lbl.custom_minimum_size = Vector2(170, 0)
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	h.add_child(lbl)
	var slider := HSlider.new()
	slider.min_value = 0
	slider.max_value = 100
	slider.step = 1
	slider.value = roundf(value * 100.0)
	slider.custom_minimum_size = Vector2(280, 36)
	slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	slider.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	slider.focus_mode = Control.FOCUS_ALL
	var track := StyleBoxFlat.new()
	track.bg_color = UiStyle.CREAM
	track.border_color = UiStyle.INK
	track.set_border_width_all(2.5)
	track.set_corner_radius_all(8)
	track.content_margin_top = 8
	track.content_margin_bottom = 8
	var fill := StyleBoxFlat.new()
	fill.bg_color = UiStyle.GREEN
	fill.set_corner_radius_all(6)
	fill.content_margin_top = 6
	fill.content_margin_bottom = 6
	slider.add_theme_stylebox_override("slider", track)
	slider.add_theme_stylebox_override("grabber_area", fill)
	slider.add_theme_stylebox_override("grabber_area_highlight", fill)
	slider.add_theme_icon_override("grabber", load(SLIDER_GRABBER))
	slider.add_theme_icon_override("grabber_highlight", load(SLIDER_GRABBER))
	slider.add_theme_icon_override("grabber_disabled", load(SLIDER_GRABBER))
	h.add_child(slider)
	var val_lbl := UiStyle.make_label("%d%%" % int(roundf(value * 100.0)), 19, UiStyle.INK_SOFT, true, 500)
	val_lbl.custom_minimum_size = Vector2(58, 0)
	val_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	val_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	h.add_child(val_lbl)
	slider.value_changed.connect(func(v: float):
		val_lbl.text = "%d%%" % int(v)
		_settings[key] = clampf(v / 100.0, 0.0, 1.0)
		settings_changed.emit(_settings.duplicate())
	)
	return h


func _toggle_row(label: String, key: String, on_text: String, off_text: String, value: bool) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	var lbl := UiStyle.make_label(label, 21, UiStyle.INK, true, 500)
	lbl.custom_minimum_size = Vector2(250, 0)
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	h.add_child(lbl)
	var btn := Button.new()
	btn.toggle_mode = true
	btn.button_pressed = value
	btn.text = on_text if value else off_text
	UiStyle.style_button(btn, "secondary", 19)
	btn.custom_minimum_size = Vector2(170, 46)
	btn.toggled.connect(func(pressed: bool):
		btn.text = on_text if pressed else off_text
		_settings[key] = pressed
		settings_changed.emit(_settings.duplicate())
	)
	h.add_child(btn)
	return h


func _build_sound() -> void:
	_set_width(640)
	_content.add_child(_heading("Sound & Accessibility", UiStyle.INK, 38))
	_content.add_child(_body("Gentle guitar, piano and marimba carry the ward. Each patient has their own quiet voice.", 17, UiStyle.INK_SOFT))
	_content.add_child(_spacer(2))
	_content.add_child(_slider_row("Music", "music", float(_settings["music"])))
	_content.add_child(_slider_row("Sound effects", "sfx", float(_settings["sfx"])))
	_content.add_child(_slider_row("Patient voices", "patients", float(_settings["patients"])))
	_content.add_child(_spacer(2))
	_content.add_child(_toggle_row("Mute all sound", "muted", "On", "Off", bool(_settings["muted"])))
	_content.add_child(_toggle_row("Reduced motion", "reduced_motion", "On", "Off", bool(_settings["reduced_motion"])))
	var note := _body("Reduced motion removes badge pops and softens screen transitions. All information is always shown in text as well.", 15, UiStyle.INK_SOFT)
	_content.add_child(note)
	var close_btn := _wide_button("Back", "primary", 24, 54)
	close_btn.name = "SoundCloseButton"
	close_btn.pressed.connect(_on_back_pressed)
	_content.add_child(close_btn)


# ── Confirmation ────────────────────────────────────────────────────────────
func _build_confirm_title() -> void:
	_set_width(540)
	_content.add_child(_heading("Return to title?", UiStyle.INK, 40))
	_content.add_child(_body("Your current run will be discarded. This cannot be undone."))
	_content.add_child(_spacer(4))
	var yes_btn := _wide_button("Yes, return to title", "coral", 24, 56)
	yes_btn.name = "ConfirmTitleYes"
	yes_btn.pressed.connect(func(): title_confirmed.emit())
	_content.add_child(yes_btn)
	var no_btn := _wide_button("Stay", "primary", 25, 58)
	no_btn.name = "ConfirmTitleNo"
	no_btn.pressed.connect(_on_back_pressed)
	_content.add_child(no_btn)
	no_btn.call_deferred("grab_focus")


# ── Result ──────────────────────────────────────────────────────────────────
func _build_result(data: Dictionary) -> void:
	_set_width(640)
	var result: Dictionary = data["result"]
	var round_num: int = int(data["round"])
	var cleared_rounds: int = int(data["cleared_rounds"])
	if result["outcome"] == "clear":
		var badge := TextureRect.new()
		badge.texture = load("res://assets/art/badge_thumbs_up.png")
		badge.custom_minimum_size = Vector2(84, 84)
		badge.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		badge.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		badge.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		_content.add_child(badge)
		_content.add_child(_heading("Shift Cleared", UiStyle.GREEN_DEEP, 48))
		_content.add_child(_body("All four patients were treated and nobody died.", 23, UiStyle.INK))
		var left_txt := ""
		var shift: Dictionary = data.get("shift", {})
		if not shift.is_empty():
			left_txt = "Shift %d of 3 cleared with %s left on the clock." % [round_num, SimEngine.format_clock(float(shift["time_left"]))]
		_content.add_child(_body(left_txt, 18, UiStyle.INK_SOFT))
		_content.add_child(_spacer(4))
		var cont_label := "Continue to Shift %d" % (round_num + 1) if round_num < 3 else "See the ending"
		var cont_btn := _wide_button(cont_label, "primary", 27, 62)
		cont_btn.name = "ResultContinueButton"
		cont_btn.pressed.connect(func(): continue_next.emit())
		_content.add_child(cont_btn)
		cont_btn.call_deferred("grab_focus")
	else:
		_content.add_child(_heading("Shift Lost", UiStyle.CORAL_DEEP, 48))
		var intro := _body("The shift could not be cleared.", 22, UiStyle.INK)
		_content.add_child(intro)
		var list_panel := PanelContainer.new()
		var lsb := UiStyle.flat_style(UiStyle.CREAM, 16, Color("#d9c9ad"), 2.5)
		lsb.content_margin_left = 18
		lsb.content_margin_right = 18
		lsb.content_margin_top = 12
		lsb.content_margin_bottom = 12
		list_panel.add_theme_stylebox_override("panel", lsb)
		_content.add_child(list_panel)
		var lcol := VBoxContainer.new()
		lcol.add_theme_constant_override("separation", 6)
		list_panel.add_child(lcol)
		for msg in result["messages"]:
			var h := HBoxContainer.new()
			h.add_theme_constant_override("separation", 10)
			var dot := PanelContainer.new()
			dot.custom_minimum_size = Vector2(14, 14)
			dot.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			dot.add_theme_stylebox_override("panel", UiStyle.flat_style(UiStyle.CORAL, 7, UiStyle.INK, 2))
			h.add_child(dot)
			var ml := UiStyle.make_label(str(msg), 22, UiStyle.INK, true, 500)
			ml.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			ml.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			ml.custom_minimum_size = Vector2(_inner_w - 86.0, 0)
			h.add_child(ml)
			lcol.add_child(h)
		_content.add_child(_spacer(2))
		_content.add_child(_body("Retry restarts the run from Shift 1. The same patients will be waiting in the same beds.", 17, UiStyle.INK_SOFT))
		_content.add_child(_spacer(2))
		var retry_btn := _wide_button("Retry", "primary", 28, 62)
		retry_btn.name = "ResultRetryButton"
		retry_btn.pressed.connect(func(): retry_run.emit())
		_content.add_child(retry_btn)
		var title_btn := _wide_button("Return to Title", "secondary", 22, 50)
		title_btn.pressed.connect(func(): title_confirmed.emit())
		_content.add_child(title_btn)
		retry_btn.call_deferred("grab_focus")


# ── Ending ──────────────────────────────────────────────────────────────────
func _build_ending(data: Dictionary) -> void:
	_set_width(640)
	var badge := TextureRect.new()
	badge.texture = load("res://assets/art/badge_thumbs_up.png")
	badge.custom_minimum_size = Vector2(96, 96)
	badge.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	badge.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	badge.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	_content.add_child(badge)
	_content.add_child(_heading("Ward 4 Cleared", UiStyle.GREEN_DEEP, 52))
	_content.add_child(_body("Ward 4 was cleared with nobody lost.", 26, UiStyle.INK))
	_content.add_child(_body("All three shifts. Every patient treated in time. The ward is quiet.", 20, UiStyle.INK_SOFT))
	_content.add_child(_spacer(4))
	var again_btn := _wide_button("Play Again", "primary", 28, 62)
	again_btn.name = "PlayAgainButton"
	again_btn.pressed.connect(func(): play_again.emit())
	_content.add_child(again_btn)
	var title_btn := _wide_button("Return to Title", "secondary", 22, 50)
	title_btn.pressed.connect(func(): title_confirmed.emit())
	_content.add_child(title_btn)
	again_btn.call_deferred("grab_focus")


# ── Restore error ───────────────────────────────────────────────────────────
func _build_restore_error(data: Dictionary) -> void:
	_set_width(580)
	_content.add_child(_heading("Session could not be restored", UiStyle.INK, 36))
	_content.add_child(_body(str(data.get("message", "The saved session could not be read safely.")), 20, UiStyle.INK_SOFT))
	_content.add_child(_body("No partial state was loaded. A fresh run is ready when you are.", 17, UiStyle.INK_SOFT))
	_content.add_child(_spacer(4))
	var ok_btn := _wide_button("Start a fresh run", "primary", 25, 58)
	ok_btn.name = "RestoreErrorOk"
	ok_btn.pressed.connect(func(): restore_error_ack.emit())
	_content.add_child(ok_btn)
	ok_btn.call_deferred("grab_focus")
