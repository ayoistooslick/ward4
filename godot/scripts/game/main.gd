extends Node
## Ward 4 game controller. Owns the authoritative game state, connects the
## ward scene and interface to SimEngine, handles input, persistence,
## lifecycle auto-pause and the portrait lock.

const WARD_SCENE := preload("res://scenes/ward/Ward3D.tscn")
const UI_SCENE := preload("res://scenes/ui/Ui.tscn")

var ward: Node
var ui: CanvasLayer
var state: Dictionary = {}
var settings: Dictionary = SaveCodec.default_settings()

var _restored := false
var _restore_error := ""
var _focus_bed := ""
var _checkpoint_acc := 0.0
var _walk_sound_acc := 0.0
var _result_delay := -1.0
var _portrait := false
var _portrait_paused := false
var _last_window_size := Vector2i.ZERO
var _js_callbacks: Array = []
var _quitting := false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	settings = Save.load_settings()
	Sound.apply_settings(settings, false)

	ward = WARD_SCENE.instantiate()
	ward.name = "Ward"
	ward.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(ward)

	ui = UI_SCENE.instantiate()
	ui.name = "UI"
	add_child(ui)
	_connect_ui()

	# Load a saved session, if any.
	var loaded: Dictionary = Save.load_state()
	if loaded.get("ok", false):
		state = loaded["state"]
		if state["phase"] != "title":
			if state["phase"] in ["preshift", "active"]:
				SimEngine.set_paused(state, true)
				_restored = true
	else:
		state = SimEngine.new_game()
		var reason: String = str(loaded.get("reason", "missing"))
		if reason == "version":
			_restore_error = "The saved session was made by a different version of Ward 4 and could not be loaded safely."
		elif reason == "corrupt":
			_restore_error = "The saved session was damaged and could not be read safely."

	ui.modal.set_settings(settings)
	ui.hud.set_sound_icon(bool(settings["muted"]))
	_install_web_listeners()
	Sound.start_music()
	_check_orientation(true)
	_enter_current_phase(true)


func _connect_ui() -> void:
	ui.start_new_run.connect(_on_start_new_run)
	ui.begin_shift.connect(_on_begin_shift)
	ui.back_to_title.connect(_on_title_confirmed)
	ui.pause_pressed.connect(_on_pause_pressed)
	ui.sound_pressed.connect(_on_sound_pressed)
	ui.resume.connect(_on_resume)
	ui.restart_run.connect(_on_restart_run)
	ui.retry_run.connect(_on_retry_run)
	ui.continue_next.connect(_on_continue_next)
	ui.play_again.connect(_on_play_again)
	ui.title_confirmed.connect(_on_title_confirmed)
	ui.restore_error_ack.connect(_on_restore_error_ack)
	ui.settings_changed.connect(_on_settings_changed)


# ── Entering phases ─────────────────────────────────────────────────────────
func _demo_shift() -> Dictionary:
	var demo: Dictionary = SimEngine.start_run(null, 20260102)
	return demo["shift"]


func _enter_current_phase(instant: bool) -> void:
	match state["phase"]:
		"title":
			_enter_title()
		"preshift":
			_enter_preshift(true)
			if _restored:
				_restored = false
				ui.modal.open("restored", {"focus": "resume"})
			elif _restore_error != "":
				ui.modal.open("restore_error", {"message": _restore_error})
				_restore_error = ""
		"active":
			_enter_active_restored()
		"result":
			_bind_ward(state["shift"])
			ward.focus_gameplay(true)
			ward.set_frozen(false)
			ward.on_result(state["shift"]["result"]["outcome"])
			ui.hide_screens()
			ui.show_result(state)
			if _restore_error != "":
				_restore_error = ""
		"ending":
			_bind_ward(state["shift"])
			ward.focus_gameplay(true)
			ward.set_frozen(false)
			ward.on_result("clear")
			ui.show_ending(state)
		_:
			_enter_title()


func _enter_title() -> void:
	_bind_ward(_demo_shift())
	ward.focus_title(true)
	ward.set_frozen(false)
	if ward.voices != null:
		# The title screen shows the ward as a quiet backdrop: no patient voices.
		ward.voices.set_paused(true)
	ui.show_title()
	Input.set_default_cursor_shape(Input.CURSOR_ARROW)
	_focus_bed = ""


func _enter_preshift(instant_camera: bool) -> void:
	_bind_ward(state["shift"])
	ward.set_frozen(true)
	ward.focus_preshift(instant_camera)
	ui.show_preshift(state)
	_focus_bed = ""
	Input.set_default_cursor_shape(Input.CURSOR_ARROW)
	_save()


func _enter_active_restored() -> void:
	_bind_ward(state["shift"])
	ward.focus_gameplay(true)
	ward.set_frozen(true)
	ui.show_active(state)
	ward.set_interactive_from_state(state)
	ui.hud.update_state(state, 0.0)
	ui.modal.open("restored", {"focus": "resume"})
	_save()


func _bind_ward(shift: Dictionary) -> void:
	ward.bind_shift(shift, bool(settings["reduced_motion"]))
	ward.reduced_motion = bool(settings["reduced_motion"])


# ── Player actions ──────────────────────────────────────────────────────────
func _on_start_new_run() -> void:
	Sound.play("ui")
	state = SimEngine.start_run(state)
	ui.fade_transition(bool(settings["reduced_motion"]))
	_enter_preshift(false)


func _on_begin_shift() -> void:
	if state["phase"] != "preshift":
		return
	if not SimEngine.begin_shift(state):
		return
	Sound.play("ui")
	ui.fade_transition(bool(settings["reduced_motion"]))
	ward.focus_gameplay(false)
	ward.set_frozen(false)
	ward.set_interactive_from_state(state)
	ui.show_active(state)
	_focus_bed = ""
	_checkpoint_acc = 0.0
	_walk_sound_acc = 0.0
	_result_delay = -1.0
	_save()


func _on_pause_pressed() -> void:
	_request_pause("")


func _on_sound_pressed() -> void:
	if state["phase"] == "active" and not state["paused"]:
		SimEngine.set_paused(state, true)
		ward.set_frozen(true)
		_save()
		Sound.play("pause")
		ui.modal.open("pause", {"note": "The ward is frozen. Resume when you are ready."})
	ui.modal.open("sound")


func _request_pause(note: String) -> void:
	if state["phase"] != "active" or state.get("paused", false):
		return
	SimEngine.set_paused(state, true)
	ward.set_frozen(true)
	ward.set_interactive_from_state(state)
	_save()
	Sound.play("pause")
	ui.modal.open("pause", {"note": note})
	Input.set_default_cursor_shape(Input.CURSOR_ARROW)


func _on_resume() -> void:
	var kind: String = ui.modal.top_kind()
	if not (kind in ["pause", "restored", "interrupted"]):
		return
	ui.modal.close()
	var phase: String = state["phase"]
	if phase == "active" or phase == "preshift":
		SimEngine.set_paused(state, false)
	if phase == "active":
		ward.set_frozen(false)
		ward.set_interactive_from_state(state)
		Sound.play("resume")
		_save()
	elif phase == "preshift":
		# Pre-shift stays frozen: the clock only starts on Start Shift.
		Sound.play("ui")
		_save()


func _on_restart_run() -> void:
	Sound.play("ui")
	state = SimEngine.retry_run(state)
	_save()


func _on_retry_run() -> void:
	Sound.play("ui")
	state = SimEngine.retry_run(state)
	_enter_preshift(false)


func _on_continue_next() -> void:
	if not SimEngine.continue_from_result(state):
		return
	Sound.play("ui")
	if state["phase"] == "ending":
		ui.modal.close()
		_save()
		_bind_ward(state["shift"])
		ward.set_frozen(false)
		ward.on_result("clear")
		ward.focus_gameplay(true)
		ui.show_ending(state)
	else:
		_enter_preshift(false)


func _on_play_again() -> void:
	Sound.play("ui")
	state = SimEngine.start_run(state)
	_enter_preshift(false)


func _on_title_confirmed() -> void:
	Sound.play("ui")
	state = SimEngine.to_title(state)
	Save.clear_save()
	ui.modal.close()
	ward.focus_gameplay(true)
	_enter_title()
	# Store the clean title state so a refresh cannot bring the old run back.
	_save()


func _on_restore_error_ack() -> void:
	ui.modal.close()
	state = SimEngine.new_game()
	Save.clear_save()
	_enter_title()
	_save()


func _on_settings_changed(new_settings: Dictionary) -> void:
	settings = SaveCodec.sanitize_settings(new_settings)
	Sound.apply_settings(settings, true)
	ui.modal.set_settings(settings)
	ui.hud.set_sound_icon(bool(settings["muted"]))
	ward.reduced_motion = bool(settings["reduced_motion"])
	if state.get("shift", null) != null and state["phase"] in ["active", "preshift"]:
		# Keep rigs in sync with reduced-motion preference for new events.
		pass


# ── Selection and input ─────────────────────────────────────────────────────
func _can_select() -> bool:
	if state.get("phase", "") != "active" or state.get("paused", false):
		return false
	if ui.modal.is_open() or _portrait:
		return false
	var shift = state.get("shift", null)
	if shift == null or shift["result"] != null:
		return false
	return shift["interaction"] == "idle"


func _select_bed(bed: String) -> void:
	if not _can_select():
		return
	var shift: Dictionary = state["shift"]
	var target: Dictionary = {}
	for p in shift["patients"]:
		if p["bed"] == bed:
			target = p
	if target.is_empty() or target["status"] != "waiting":
		return
	var events: Array = SimEngine.select_bed(state, bed)
	if events.is_empty():
		return
	_focus_bed = ""
	ward.set_focus("")
	_handle_events(events)
	ward.set_interactive_from_state(state)
	ui.hud.update_state(state, 0.0)
	_save()


func _waiting_beds_in_order() -> Array:
	var out: Array = []
	var shift = state.get("shift", null)
	if shift == null:
		return out
	var by_bed: Dictionary = {}
	for p in shift["patients"]:
		by_bed[p["bed"]] = p
	for bed in CastData.BED_IDS:
		if by_bed.has(bed) and by_bed[bed]["status"] == "waiting":
			out.append(bed)
	return out


func _cycle_focus(direction: int) -> void:
	var waiting: Array = _waiting_beds_in_order()
	if waiting.is_empty():
		_focus_bed = ""
		ward.set_focus("")
		return
	var idx: int = waiting.find(_focus_bed)
	if idx == -1:
		idx = 0 if direction > 0 else waiting.size() - 1
	else:
		idx = (idx + direction + waiting.size()) % waiting.size()
	_focus_bed = waiting[idx]
	ward.set_focus(_focus_bed)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		_handle_key(event)
	elif event is InputEventMouseMotion:
		_update_hover(event.position)
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		_handle_click(event.position)
	elif event is InputEventScreenTouch and event.pressed:
		_handle_click(event.position)


func _handle_key(event: InputEventKey) -> void:
	var code: int = event.keycode
	if code == KEY_ESCAPE:
		if ui.modal.is_open():
			var kind: String = ui.modal.top_kind()
			if kind in ["controls", "sound", "confirm_title"]:
				Sound.play("ui")
				ui.modal.back()
			elif kind in ["pause", "restored", "interrupted"]:
				_on_resume()
			return
		if state["phase"] == "active" and not state["paused"]:
			_request_pause("")
		return
	if ui.modal.is_open() or _portrait:
		return
	if state["phase"] == "active" and not state.get("paused", false):
		if code == KEY_TAB:
			if _can_select():
				_cycle_focus(-1 if event.shift_pressed else 1)
				Sound.play("ui", 0.6)
		elif code == KEY_ENTER or code == KEY_KP_ENTER or code == KEY_SPACE:
			if _focus_bed != "" and _can_select():
				_select_bed(_focus_bed)
		elif code == KEY_A:
			_select_bed("A")
		elif code == KEY_B:
			_select_bed("B")
		elif code == KEY_C:
			_select_bed("C")
		elif code == KEY_D:
			_select_bed("D")
		elif code == KEY_1:
			_select_bed("A")
		elif code == KEY_2:
			_select_bed("B")
		elif code == KEY_3:
			_select_bed("C")
		elif code == KEY_4:
			_select_bed("D")


func _handle_click(screen_pos: Vector2) -> void:
	if not _can_select():
		return
	var world_pos: Vector2 = ward.mouse_to_world(screen_pos)
	var bed: String = ward.bed_at(world_pos)
	if bed != "":
		_select_bed(bed)


func _update_hover(screen_pos: Vector2) -> void:
	if not _can_select():
		ward.set_hover("")
		Input.set_default_cursor_shape(Input.CURSOR_ARROW)
		return
	var world_pos: Vector2 = ward.mouse_to_world(screen_pos)
	var bed: String = ward.bed_at(world_pos)
	var valid := false
	if bed != "":
		for p in state["shift"]["patients"]:
			if p["bed"] == bed and p["status"] == "waiting":
				valid = true
	if valid:
		ward.set_hover(bed)
		Input.set_default_cursor_shape(Input.CURSOR_POINTING_HAND)
	else:
		ward.set_hover("")
		Input.set_default_cursor_shape(Input.CURSOR_ARROW)


# ── Simulation events ───────────────────────────────────────────────────────
func _handle_events(events: Array) -> void:
	for e in events:
		ward.handle_event(e, state)
		match e["type"]:
			"select":
				Sound.play("select")
				_walk_sound_acc = 0.0
			"treat_start":
				Sound.play("treatStart")
			"treat_done":
				Sound.play("treatDone")
			"death":
				Sound.play("death")
				ui.hud.show_toast(str(e["text"]), "death")
			"shift_clear":
				Sound.play("shiftClear")
				_result_delay = 0.5
			"shift_loss":
				Sound.play("shiftLoss")
				_result_delay = 0.5


func _process(delta: float) -> void:
	_check_orientation(false)

	if state.is_empty():
		return
	var phase: String = state["phase"]
	var shift = state.get("shift", null)

	if phase == "active" and not state.get("paused", false) and not ui.modal.is_open() and not _portrait:
		var events: Array = SimEngine.advance(state, delta)
		if not events.is_empty():
			_handle_events(events)
			ward.set_interactive_from_state(state)
		if state["phase"] == "result":
			# The shift just ended (clear or loss): lock in the result, save it,
			# then show the result panel after a short beat.
			_on_reached_result()
		else:
			# Soft footstep loop while the nurse walks.
			if state["shift"]["interaction"] == "walking":
				_walk_sound_acc += delta
				if _walk_sound_acc >= 0.32:
					_walk_sound_acc = 0.0
					Sound.play("walk", 0.55)
			# Periodic checkpoint so an unexpected interruption loses little.
			_checkpoint_acc += delta
			if _checkpoint_acc >= 0.25:
				_checkpoint_acc = 0.0
				_save()

	# Animate the ward and HUD from the authoritative state.
	if shift != null and phase in ["active", "preshift", "result", "ending"]:
		if not ward.frozen:
			ward.sync(state, delta)
	if phase == "active" and shift != null:
		ui.hud.update_state(state, delta)

	# Small delay so the final thumbs-up or reaction reads before the result.
	if _result_delay > 0.0:
		_result_delay -= delta
		if _result_delay <= 0.0:
			_result_delay = -1.0
			ui.hud.hide_toast()
			ui.show_result(state)


func _on_reached_result() -> void:
	var outcome: String = state["shift"]["result"]["outcome"]
	ward.on_result(outcome)
	ward.set_interactive_from_state(state)
	_checkpoint_acc = 0.0
	_save()
	if _result_delay <= 0.0:
		_result_delay = 0.5


func _save() -> void:
	Save.save_state(state)


# ── Lifecycle: visibility, focus, page hide ─────────────────────────────────
func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT or what == NOTIFICATION_APPLICATION_PAUSED:
		_auto_interrupt()
	elif what == NOTIFICATION_WM_CLOSE_REQUEST:
		_save()
	elif what == NOTIFICATION_WM_SIZE_CHANGED:
		_check_orientation(false)


func _auto_interrupt() -> void:
	if state.is_empty():
		return
	var phase: String = state.get("phase", "")
	if phase != "active":
		if phase in ["preshift", "result", "ending"]:
			_save()
		return
	if state.get("paused", false):
		_save()
		return
	SimEngine.set_paused(state, true)
	ward.set_frozen(true)
	ward.set_interactive_from_state(state)
	_save()
	if not ui.modal.is_open():
		Sound.play("pause")
		ui.modal.open("interrupted", {"focus": "resume"})
	else:
		ui.modal.open("interrupted", {"focus": "resume"})


func _install_web_listeners() -> void:
	if not OS.has_feature("web"):
		return
	var cb_interrupt := JavaScriptBridge.create_callback(_on_js_interrupt)
	var cb_visible := JavaScriptBridge.create_callback(_on_js_interrupt)
	_js_callbacks.append(cb_interrupt)
	_js_callbacks.append(cb_visible)
	var win = JavaScriptBridge.get_interface("window")
	var doc = JavaScriptBridge.get_interface("document")
	if doc != null:
		doc.addEventListener("visibilitychange", cb_visible)
	if win != null:
		win.addEventListener("blur", cb_interrupt)
		win.addEventListener("pagehide", cb_interrupt)
		win.addEventListener("beforeunload", cb_interrupt)


func _on_js_interrupt(_args: Array = []) -> void:
	_auto_interrupt()


# ── Orientation (landscape only) ────────────────────────────────────────────
func _check_orientation(instant: bool) -> void:
	var size: Vector2i = DisplayServer.window_get_size()
	if OS.has_feature("web"):
		var win = JavaScriptBridge.get_interface("window")
		if win != null:
			size = Vector2i(int(win.innerWidth), int(win.innerHeight))
	if size == _last_window_size and not instant:
		return
	if size.x <= 0 or size.y <= 0:
		return
	_last_window_size = size
	var is_portrait: bool = float(size.y) > float(size.x) * 1.02
	if is_portrait == _portrait and not instant:
		return
	_portrait = is_portrait
	var root: Window = get_tree().root
	if root != null:
		root.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_EXPAND if is_portrait else Window.CONTENT_SCALE_ASPECT_KEEP
	if ui != null and ui.portrait != null:
		ui.set_portrait(is_portrait)
	if is_portrait:
		if not state.is_empty() and state["phase"] == "active" and not state.get("paused", false):
			SimEngine.set_paused(state, true)
			ward.set_frozen(true)
			ward.set_interactive_from_state(state)
			_save()
			_portrait_paused = true
	else:
		if _portrait_paused:
			_portrait_paused = false
			if state["phase"] == "active":
				ui.modal.open("pause", {"note": "Welcome back. Press Resume to continue."})
