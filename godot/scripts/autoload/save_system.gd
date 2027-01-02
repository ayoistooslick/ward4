extends Node
## Autoload "Save": local persistence for the active run and preferences.
## Uses Godot's user:// storage (IndexedDB on the web build, a local file on
## desktop). All validation lives in SaveCodec.

var storage_ok := true


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS


func save_state(state: Dictionary) -> bool:
	var ok: bool = SaveCodec.save_to_path(SaveCodec.SAVE_PATH, state)
	storage_ok = ok
	return ok


func load_state() -> Dictionary:
	return SaveCodec.load_from_path(SaveCodec.SAVE_PATH)


func clear_save() -> void:
	var dir := DirAccess.open("user://")
	if dir != null and dir.file_exists("ward4_save.json"):
		dir.remove("ward4_save.json")


func save_settings(settings: Dictionary) -> void:
	SaveCodec.save_settings_to_path(SaveCodec.SETTINGS_PATH, settings)


func load_settings() -> Dictionary:
	return SaveCodec.load_settings_from_path(SaveCodec.SETTINGS_PATH)
