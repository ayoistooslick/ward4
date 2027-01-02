class_name UiStyle
extends RefCounted
## Shared visual language for the Ward 4 interface: warm paper panels, dark
## plum outlines, rounded corners, soft shadows, Fredoka headings and Nunito
## body text. Everything is built from code so no stock Godot theme shows.

const INK := Color("#3a2c3c")
const INK_SOFT := Color("#5b4a5c")
const PAPER := Color("#fffaf0")
const PAPER_DARK := Color("#f4e9d6")
const CREAM := Color("#fbf4e6")
const TEAL := Color("#6fa8a0")
const TEAL_DEEP := Color("#4c7f79")
const CORAL := Color("#e8705f")
const CORAL_DEEP := Color("#c2533f")
const GOLD := Color("#f2c14e")
const GREEN := Color("#5fa878")
const GREEN_DEEP := Color("#3f8560")
const PURPLE := Color("#7d5aa6")
const PLUM_DARK := Color("#2c2036")
const SLATE := Color("#6a7a8c")

const TTF_HEADING := "res://assets/fonts/Fredoka.ttf"
const TTF_BODY := "res://assets/fonts/Nunito.ttf"

static var _cache: Dictionary = {}


static func heading_font(weight: int = 600) -> FontVariation:
	var key := "head_%d" % weight
	if _cache.has(key):
		return _cache[key]
	var fv := FontVariation.new()
	fv.base_font = load(TTF_HEADING)
	fv.variation_opentype = {0x77676874: weight}
	_cache[key] = fv
	return fv


static func body_font(weight: int = 600) -> FontVariation:
	var key := "body_%d" % weight
	if _cache.has(key):
		return _cache[key]
	var fv := FontVariation.new()
	fv.base_font = load(TTF_BODY)
	fv.variation_opentype = {0x77676874: weight}
	_cache[key] = fv
	return fv


static func panel_style(bg: Color = PAPER, border: Color = INK, radius: int = 24, border_w: int = 4, shadow: int = 14, pad: int = 0) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w)
	sb.set_corner_radius_all(radius)
	sb.shadow_color = Color(0.12, 0.07, 0.16, 0.35)
	sb.shadow_size = shadow
	sb.shadow_offset = Vector2(0, 6)
	sb.anti_aliasing = true
	if pad > 0:
		sb.content_margin_left = pad
		sb.content_margin_right = pad
		sb.content_margin_top = pad
		sb.content_margin_bottom = pad
	return sb


static func flat_style(bg: Color, radius: int = 14, border: Color = Color.TRANSPARENT, border_w: int = 0) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w)
	sb.set_corner_radius_all(radius)
	sb.anti_aliasing = true
	return sb


static func button_style(kind: String, state: String = "normal") -> StyleBoxFlat:
	var bg := GREEN
	var border := INK
	var shadow_col := GREEN_DEEP
	match kind:
		"primary":
			bg = GREEN
			shadow_col = GREEN_DEEP
		"secondary":
			bg = PAPER
			shadow_col = Color("#d8c9b3")
		"coral":
			bg = CORAL
			shadow_col = CORAL_DEEP
		"teal":
			bg = TEAL
			shadow_col = TEAL_DEEP
		"ghost":
			bg = Color(PAPER, 0.92)
			shadow_col = Color("#d8c9b3")
	if state == "hover":
		bg = bg.lightened(0.12)
	elif state == "pressed":
		bg = bg.darkened(0.08)
	elif state == "disabled":
		bg = Color("#cfc7bb")
		shadow_col = Color("#b3aa9c")
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(18)
	sb.shadow_color = shadow_col
	sb.shadow_size = 0
	sb.shadow_offset = Vector2(0, 4 if state != "pressed" else 1)
	sb.content_margin_left = 26
	sb.content_margin_right = 26
	sb.content_margin_top = 12
	sb.content_margin_bottom = 14
	sb.anti_aliasing = true
	# A solid bottom edge gives the chunky illustrated button look.
	sb.expand_margin_bottom = 0
	return sb


static func style_button(btn: Button, kind: String = "primary", font_size: int = 24) -> void:
	btn.add_theme_stylebox_override("normal", button_style(kind, "normal"))
	btn.add_theme_stylebox_override("hover", button_style(kind, "hover"))
	btn.add_theme_stylebox_override("pressed", button_style(kind, "pressed"))
	btn.add_theme_stylebox_override("focus", button_style(kind, "hover"))
	btn.add_theme_stylebox_override("disabled", button_style(kind, "disabled"))
	var fg := PAPER if kind in ["primary", "coral", "teal"] else INK
	btn.add_theme_color_override("font_color", fg)
	btn.add_theme_color_override("font_hover_color", fg)
	btn.add_theme_color_override("font_pressed_color", fg)
	btn.add_theme_color_override("font_focus_color", fg)
	btn.add_theme_color_override("font_disabled_color", INK_SOFT)
	btn.add_theme_font_override("font", heading_font(600))
	btn.add_theme_font_size_override("font_size", font_size)
	btn.focus_mode = Control.FOCUS_ALL
	btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND


static func make_label(text: String, size: int = 20, color: Color = INK, heading: bool = false, weight: int = 600) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", heading_font(weight) if heading else body_font(weight))
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	return l


static func make_rich(text: String, size: int = 20, color: Color = INK, weight: int = 600) -> RichTextLabel:
	var l := RichTextLabel.new()
	l.bbcode_enabled = true
	l.fit_content = true
	l.scroll_active = false
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_font_override("normal_font", body_font(weight))
	l.add_theme_font_override("bold_font", body_font(800))
	l.add_theme_font_override("italics_font", body_font(weight))
	l.add_theme_font_override("bold_italics_font", body_font(800))
	l.add_theme_font_size_override("normal_font_size", size)
	l.add_theme_font_size_override("bold_font_size", size)
	l.add_theme_font_size_override("italics_font_size", size)
	l.add_theme_font_size_override("bold_italics_font_size", size)
	l.add_theme_color_override("default_color", color)
	l.text = text
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func make_button(text: String, kind: String = "primary", font_size: int = 24, min_size: Vector2 = Vector2(220, 58)) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = min_size
	style_button(b, kind, font_size)
	return b
