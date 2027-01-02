class_name BedSlot3D
extends Node3D
## 3D bed slot. Mirrors the 2D BedSlot public surface used by Ward3D and main.

const SCALE_2D := 0.01

var bed_id := ""
var patient_id := ""
var is_setup := false
var patient_def: Dictionary = {}
var rig: PatientRig3D

var selected := false
var hovered := false
var focused := false
var interactive := false
var treating := false
var treated := false
var dead := false
var treating_pct := 0.0

var bed_mesh: MeshInstance3D
var name_label: Label3D
var name_tag: Node3D
var badge: MeshInstance3D
var select_ring: MeshInstance3D
var progress_bar: MeshInstance3D
var _pulse := 0.0


func setup(p_bed: String, p_patient_id: String) -> void:
	bed_id = p_bed
	patient_id = p_patient_id
	patient_def = CastData.get_patient(patient_id)

	# Position from 2D layout.
	var center2: Vector2 = CastData.STANDS[p_bed]
	position = _to3(center2)
	# Bed frame mesh.
	bed_mesh = MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(1.6, 0.3, 0.9)
	bed_mesh.mesh = bm
	bed_mesh.position = Vector3(0, 0.15, 0)
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(0.55, 0.6, 0.7)
	bed_mesh.material_override = bmat
	add_child(bed_mesh)

	# Mattress.
	var mattress := MeshInstance3D.new()
	var mm := BoxMesh.new()
	mm.size = Vector3(1.5, 0.12, 0.85)
	mattress.mesh = mm
	mattress.position = Vector3(0, 0.32, 0)
	var mmat := StandardMaterial3D.new()
	mmat.albedo_color = Color(0.75, 0.4, 0.6)
	mattress.material_override = mmat
	add_child(mattress)

	# Patient rig.
	rig = PatientRig3D.new()
	rig.name = "Patient"
	rig.position = Vector3(0, 0.4, 0)
	add_child(rig)
	rig.setup(patient_id)

	# Name tag (billboard label).
	name_tag = Node3D.new()
	name_tag.name = "NameTag"
	name_tag.position = Vector3(0, 1.4, 0)
	add_child(name_tag)
	name_label = Label3D.new()
	name_label.text = "%s, %d" % [patient_def["name"], int(patient_def["age"])]
	name_label.font_size = 28
	name_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	name_label.modulate = Color(1, 1, 1, 1)
	name_tag.add_child(name_label)

	# Selection ring.
	select_ring = MeshInstance3D.new()
	var trm := TorusMesh.new()
	trm.inner_radius = 0.85
	trm.outer_radius = 0.95
	select_ring.mesh = trm
	select_ring.position = Vector3(0, 0.05, 0)
	select_ring.visible = false
	var srm := StandardMaterial3D.new()
	srm.albedo_color = Color(1.0, 0.85, 0.3, 0.8)
	srm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	select_ring.material_override = srm
	add_child(select_ring)

	# Progress bar (hidden unless treating).
	progress_bar = MeshInstance3D.new()
	var pbm := BoxMesh.new()
	pbm.size = Vector3(1.0, 0.08, 0.06)
	progress_bar.mesh = pbm
	progress_bar.position = Vector3(0, 1.6, 0)
	progress_bar.visible = false
	var pbmat := StandardMaterial3D.new()
	pbmat.albedo_color = Color(0.3, 0.85, 0.4)
	progress_bar.material_override = pbmat
	add_child(progress_bar)

	# Badge (thumbs up) - simple sphere.
	badge = MeshInstance3D.new()
	var bsm := SphereMesh.new()
	bsm.radius = 0.12
	badge.mesh = bsm
	badge.position = Vector3(0.6, 1.2, 0)
	badge.visible = false
	var bmat2 := StandardMaterial3D.new()
	bmat2.albedo_color = Color(0.3, 0.85, 0.4)
	badge.material_override = bmat2
	add_child(badge)

	is_setup = true


func _to3(p2: Vector2) -> Vector3:
	return Vector3((p2.x - 640.0) * SCALE_2D, 0.0, (p2.y - 360.0) * SCALE_2D)


func reset_for(patient_id_new: String, reduced_motion: bool = false) -> void:
	patient_id = patient_id_new
	patient_def = CastData.get_patient(patient_id)
	name_label.text = "%s, %d" % [patient_def["name"], int(patient_def["age"])]
	name_tag.modulate = Color(1, 1, 1, 1) if false else Color(1,1,1,1)
	name_label.modulate = Color(1, 1, 1, 1)
	badge.visible = false
	selected = false
	hovered = false
	focused = false
	interactive = false
	treating = false
	treated = false
	dead = false
	treating_pct = 0.0
	# Rebuild patient rig.
	if rig != null:
		rig.queue_free()
	rig = PatientRig3D.new()
	rig.name = "Patient"
	rig.position = Vector3(0, 0.4, 0)
	add_child(rig)
	rig.setup(patient_id)


func set_selected(value: bool) -> void:
	selected = value
	select_ring.visible = value
	if select_ring.material_override != null:
		(select_ring.material_override as StandardMaterial3D).albedo_color = Color(1.0, 0.85, 0.3, 0.9) if value else Color(1.0, 0.85, 0.3, 0.4)


func set_hovered(value: bool) -> void:
	hovered = value
	# tint bed mesh
	if bed_mesh != null and bed_mesh.material_override != null:
		(bed_mesh.material_override as StandardMaterial3D).albedo_color = Color(0.7, 0.75, 0.85) if value else Color(0.55, 0.6, 0.7)


func set_focused(value: bool) -> void:
	focused = value


func set_interactive(value: bool) -> void:
	interactive = value
	if not value:
		hovered = false
		focused = false


func set_treating(pct: float) -> void:
	treating = true
	treating_pct = pct
	name_label.visible = false
	progress_bar.visible = true
	if progress_bar != null:
		progress_bar.scale.x = maxf(0.05, pct)


func clear_treating() -> void:
	treating = false
	treating_pct = 0.0
	name_label.visible = true
	progress_bar.visible = false
	progress_bar.scale.x = 1.0


func show_treated(reduced_motion: bool = false) -> void:
	clear_treating()
	treated = true
	dead = false
	interactive = false
	selected = false
	hovered = false
	badge.visible = true
	if rig != null:
		rig.play_treated()


func show_dead(reduced_motion: bool = false) -> void:
	clear_treating()
	dead = true
	interactive = false
	selected = false
	hovered = false
	focused = false
	badge.visible = true
	if badge.material_override != null:
		(badge.material_override as StandardMaterial3D).albedo_color = Color(0.6, 0.6, 0.6)
	if rig != null:
		rig.play_dead(reduced_motion)
	name_label.modulate = Color(1, 1, 1, 0.72)


func hide_badge() -> void:
	badge.visible = false


func queue_redraw() -> void:
	pass


func _process(delta: float) -> void:
	if selected or treating:
		_pulse += delta
		select_ring.rotation.y += delta * 1.5
		if select_ring != null:
			select_ring.visible = selected
	# Billboard name tag handled by Label3D billboard property.
	if name_label != null:
		name_label.visible = not treating
