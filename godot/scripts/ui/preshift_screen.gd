extends Control
## Pre-shift screen: the frozen ward sits on the left and a paper patient
## form sits on the right. Only name, age and the surface line are shown.
## No diagnosis, deadline or priority is ever displayed here.

signal start_pressed
signal back_pressed

var _panel: PanelContainer
var _heading: Label
var _sub: Label
var _dots: HBoxContainer
var _rows: VBoxContainer
var _clock_label: Label
var _start_btn: Button
var _turn_label: Label


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	_build()


func _build() -> void:
	_panel = PanelContainer.new()
	_panel.position = Vector2(900, 24)
	_panel.size = Vector2(370, 676)
	_panel.add_theme_stylebox_override("panel", UiStyle.panel_style(UiStyle.PAPER, UiStyle.INK, 26, 4, 16))
	add_child(_panel)

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 20)
	margin.add_theme_constant_override("margin_right", 20)
	margin.add_theme_constant_override("margin_top", 14)
	margin.add_theme_constant_override("margin_bottom", 16)
	_panel.add_child(margin)

	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	margin.add_child(col)

	var head_row := HBoxContainer.new()
	col.add_child(head_row)
	_heading = UiStyle.make_label("Shift 1 of 3", 34, UiStyle.INK, true, 600)
	_heading.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head_row.add_child(_heading)
	_dots = HBoxContainer.new()
	_dots.add_theme_constant_override("separation", 5)
	_dots.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	head_row.add_child(_dots)
	for i in 3:
		var dot := PanelContainer.new()
		dot.custom_minimum_size = Vector2(26, 26)
		dot.add_theme_stylebox_override("panel", UiStyle.flat_style(UiStyle.TEAL, 13, UiStyle.INK, 2))
		var dl := UiStyle.make_label(str(i + 1), 14, UiStyle.PAPER, true, 600)
		dl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		dot.add_child(dl)
		_dots.add_child(dot)

	_sub = UiStyle.make_label("Read the room. Who needs you first?", 16, UiStyle.INK_SOFT, false, 600)
	col.add_child(_sub)

	_rows = VBoxContainer.new()
	_rows.add_theme_constant_override("separation", 10)
	_rows.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col.add_child(_rows)

	# Frozen clock chip
	var clock_panel := PanelContainer.new()
	clock_panel.add_theme_stylebox_override("panel", UiStyle.flat_style(UiStyle.CREAM, 14, UiStyle.INK, 2.5))
	var clock_row := HBoxContainer.new()
	clock_row.add_theme_constant_override("separation", 10)
	clock_panel.add_child(clock_row)
	var clk_icon := TextureRect.new()
	clk_icon.texture = load("res://assets/art/badge_rest.png")
	clk_icon.custom_minimum_size = Vector2(30, 30)
	clk_icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	clk_icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	clock_row.add_child(clk_icon)
	_clock_label = UiStyle.make_label("0:59", 28, UiStyle.INK, true, 600)
	clock_row.add_child(_clock_label)
	_turn_label = UiStyle.make_label("Frozen until Start", 14, UiStyle.INK_SOFT, false, 600)
	_turn_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_turn_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_turn_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	clock_row.add_child(_turn_label)
	col.add_child(clock_panel)

	_start_btn = UiStyle.make_button("Start Shift", "primary", 28, Vector2(0, 62))
	_start_btn.name = "BeginShiftButton"
	_start_btn.pressed.connect(func(): start_pressed.emit())
	col.add_child(_start_btn)

	var back_btn := UiStyle.make_button("Back to Title", "secondary", 19, Vector2(0, 44))
	back_btn.name = "BackToTitleButton"
	back_btn.pressed.connect(func(): back_pressed.emit())
	col.add_child(back_btn)


func show_for(state: Dictionary) -> void:
	var shift: Dictionary = state["shift"]
	var round_num: int = int(shift["round"])
	_heading.text = "Shift %d of 3" % round_num
	# Shift progress dots: cleared shifts are green, current is gold.
	var idx := 0
	for child in _dots.get_children():
		var sb: StyleBoxFlat = (child as PanelContainer).get_theme_stylebox("panel")
		if idx + 1 < round_num:
			sb.bg_color = UiStyle.GREEN
		elif idx + 1 == round_num:
			sb.bg_color = UiStyle.GOLD
		else:
			sb.bg_color = Color("#d8cdbb")
		idx += 1
	for c in _rows.get_children():
		c.queue_free()
	# Order the form by bed letter so the room is easy to match to the list.
	var by_bed: Dictionary = {}
	for p in shift["patients"]:
		by_bed[p["bed"]] = p
	for bed in CastData.BED_IDS:
		var p: Dictionary = by_bed.get(bed, {})
		if p.is_empty():
			continue
		var def: Dictionary = CastData.get_patient(p["id"])
		_rows.add_child(_make_row(bed, def))
	_clock_label.text = SimEngine.format_clock(float(shift["time_left"]))
	_turn_label.text = "Frozen until Start"
	visible = true
	_start_btn.disabled = false


func _make_row(bed: String, def: Dictionary) -> PanelContainer:
	var row := PanelContainer.new()
	var sb := UiStyle.flat_style(UiStyle.CREAM, 14, Color("#d9c9ad"), 2)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 9
	sb.content_margin_bottom = 10
	row.add_theme_stylebox_override("panel", sb)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 10)
	row.add_child(h)
	var chip := PanelContainer.new()
	chip.custom_minimum_size = Vector2(34, 34)
	chip.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	chip.add_theme_stylebox_override("panel", UiStyle.flat_style(UiStyle.TEAL, 17, UiStyle.INK, 2.4))
	var cl := UiStyle.make_label(bed, 19, UiStyle.PAPER, true, 600)
	cl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	chip.add_child(cl)
	h.add_child(chip)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation", 0)
	h.add_child(col)
	var name_row := HBoxContainer.new()
	name_row.add_theme_constant_override("separation", 8)
	col.add_child(name_row)
	name_row.add_child(UiStyle.make_label(str(def["name"]), 21, UiStyle.INK, true, 600))
	var age := UiStyle.make_label("age %d" % int(def["age"]), 14, UiStyle.INK_SOFT, false, 700)
	age.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	age.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	name_row.add_child(age)
	var form := Label.new()
	form.text = "“%s”" % str(def["form"])
	form.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	form.add_theme_font_override("font", UiStyle.body_font(600))
	form.add_theme_font_size_override("font_size", 15)
	form.add_theme_color_override("font_color", UiStyle.INK_SOFT)
	form.add_theme_constant_override("line_spacing", 0)
	form.custom_minimum_size = Vector2(250, 0)
	col.add_child(form)
	row.set_meta("patient_id", def["id"])
	return row


func focus_default() -> void:
	if is_visible_in_tree() and _start_btn != null:
		_start_btn.grab_focus()
