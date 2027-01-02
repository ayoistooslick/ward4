extends CanvasLayer
## Ward 4 interface root. Hosts the separate screen scenes (title, pre-shift
## form, HUD, modal host, portrait blocker), a soft vignette and cross-fade,
## and forwards every player action to the game controller.

signal start_new_run
signal begin_shift
signal back_to_title
signal pause_pressed
signal sound_pressed
signal resume
signal restart_run
signal retry_run
signal continue_next
signal play_again
signal title_confirmed
signal restore_error_ack
signal settings_changed(settings)

const TITLE_SCENE := preload("res://scenes/ui/TitleScreen.tscn")
const PRESHIFT_SCENE := preload("res://scenes/ui/PreshiftScreen.tscn")
const HUD_SCENE := preload("res://scenes/ui/Hud.tscn")
const MODAL_SCENE := preload("res://scenes/ui/ModalHost.tscn")
const PORTRAIT_SCENE := preload("res://scenes/ui/PortraitOverlay.tscn")
const VIGNETTE_SHADER := preload("res://shaders/vignette.gdshader")

var root: Control
var title: Control
var preshift: Control
var hud: Control
var modal: Control
var portrait: Control
var fade: ColorRect
var _fade_tween: Tween


func _ready() -> void:
	layer = 10
	root = Control.new()
	root.name = "Root"
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	var vignette := ColorRect.new()
	vignette.name = "Vignette"
	vignette.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var vmat := ShaderMaterial.new()
	vmat.shader = VIGNETTE_SHADER
	vignette.material = vmat
	root.add_child(vignette)

	title = TITLE_SCENE.instantiate()
	title.name = "TitleScreen"
	root.add_child(title)
	preshift = PRESHIFT_SCENE.instantiate()
	preshift.name = "PreshiftScreen"
	root.add_child(preshift)
	hud = HUD_SCENE.instantiate()
	hud.name = "Hud"
	root.add_child(hud)
	modal = MODAL_SCENE.instantiate()
	modal.name = "ModalHost"
	root.add_child(modal)
	portrait = PORTRAIT_SCENE.instantiate()
	portrait.name = "PortraitOverlay"
	root.add_child(portrait)

	fade = ColorRect.new()
	fade.name = "Fade"
	fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	fade.color = Color("#2c2036")
	fade.modulate = Color(1, 1, 1, 0)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(fade)

	# Wire screen signals to this root.
	title.start_pressed.connect(func(): start_new_run.emit())
	title.controls_pressed.connect(func(): modal.open("controls"))
	title.sound_pressed.connect(func(): modal.open("sound"))
	preshift.start_pressed.connect(func(): begin_shift.emit())
	preshift.back_pressed.connect(func(): back_to_title.emit())
	hud.pause_pressed.connect(func(): pause_pressed.emit())
	hud.sound_pressed.connect(func(): sound_pressed.emit())
	modal.resume.connect(func(): resume.emit())
	modal.restart_run.connect(func(): restart_run.emit())
	modal.retry_run.connect(func(): retry_run.emit())
	modal.continue_next.connect(func(): continue_next.emit())
	modal.play_again.connect(func(): play_again.emit())
	modal.title_confirmed.connect(func(): title_confirmed.emit())
	modal.restore_error_ack.connect(func(): restore_error_ack.emit())
	modal.settings_changed.connect(func(s: Dictionary): settings_changed.emit(s))

	show_title()


func show_title() -> void:
	title.visible = true
	preshift.visible = false
	hud.visible = false
	modal.close()


func show_preshift(state: Dictionary) -> void:
	title.visible = false
	preshift.visible = true
	hud.visible = false
	modal.close()
	preshift.show_for(state)


func show_active(state: Dictionary) -> void:
	title.visible = false
	preshift.visible = false
	hud.visible = true
	modal.close()
	hud.hide_toast()
	hud.set_sound_icon(bool(Sound.settings.get("muted", false)))


func show_ending(state: Dictionary) -> void:
	title.visible = false
	preshift.visible = false
	hud.visible = false
	modal.open("ending", {"state": state})


func show_result(state: Dictionary) -> void:
	title.visible = false
	preshift.visible = false
	hud.visible = false
	var shift: Dictionary = state["shift"]
	modal.open("result", {
		"result": shift["result"],
		"round": int(shift["round"]),
		"cleared_rounds": int(state["cleared_rounds"]),
		"shift": shift,
	})


func hide_screens() -> void:
	title.visible = false
	preshift.visible = false
	hud.visible = false


func fade_transition(reduced_motion: bool = false) -> void:
	if reduced_motion:
		return
	if _fade_tween != null and _fade_tween.is_valid():
		_fade_tween.kill()
	fade.modulate.a = 0.0
	_fade_tween = create_tween()
	_fade_tween.tween_property(fade, "modulate:a", 0.42, 0.14).set_trans(Tween.TRANS_SINE)
	_fade_tween.tween_property(fade, "modulate:a", 0.0, 0.26).set_trans(Tween.TRANS_SINE)


func set_portrait(blocked: bool) -> void:
	portrait.set_blocked(blocked)
