extends Control
func _ready() -> void:
	print("SMOKE_OK")
	if OS.get_cmdline_user_args().has("--quit"):
		get_tree().quit()
