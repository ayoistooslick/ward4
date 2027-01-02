extends SceneTree
func _initialize() -> void:
	var root := Node2D.new()
	var sk := Skeleton2D.new()
	sk.name = "Skeleton"
	root.add_child(sk)
	var b := Bone2D.new()
	b.name = "hip"
	b.position = Vector2(0, -94)
	sk.add_child(b)
	b.rest = Transform2D(0.0, Vector2(0, -94))
	var c := Bone2D.new()
	c.name = "arm"
	c.position = Vector2(10, 0)
	b.add_child(c)
	c.rest = Transform2D(0.0, Vector2(10, 0))
	var s := Sprite2D.new()
	s.position = Vector2(0, 20)
	c.add_child(s)
	var ap := AnimationPlayer.new()
	root.add_child(ap)
	var lib := AnimationLibrary.new()
	var a := Animation.new()
	a.length = 1.0
	var t := a.add_track(Animation.TYPE_VALUE)
	a.track_set_path(t, "Skeleton/hip/arm:rotation")
	a.track_insert_key(t, 0.0, 0.0)
	a.track_insert_key(t, 1.0, 1.5708)
	lib.add_animation("swing", a)
	ap.add_animation_library("", lib)
	get_root().add_child(root)
	ap.play("swing")
	ap.seek(0.5, true)
	print("P1 sprite global: ", s.global_position, " bone rot: ", c.rotation)
	# now advance via process frames
	await process_frame
	await process_frame
	ap.seek(0.75, true)
	await process_frame
	print("P1 after frames: ", s.global_position, " bone rot: ", c.rotation)
	# variant: no seek at all, let it play
	ap.seek(0.0, true)
	ap.play("swing")
	ap.advance(0.6)
	print("P1 advance: ", s.global_position, " bone rot: ", c.rotation)
	quit()
