class_name PatientRig3D
extends Node3D
## 3D patient presentation. A lying figure in bed with per-patient breathing
## and state reactions. Mirrors the 2D PatientRig public surface.

var patient_id := ""
var status := "waiting"
var _bob_phase := 0.0
var _breath_speed := 1.0
var mat: StandardMaterial3D
var desat_amount := 0.0

var body: MeshInstance3D
var head: MeshInstance3D
var arm: MeshInstance3D
var hips: Node3D


func setup(id: String) -> void:
	patient_id = id
	# Vary breathing by patient id hash.
	_breath_speed = 0.8 + float(abs(hash(id)) % 7) * 0.12
	_build()


func _build() -> void:
	mat = StandardMaterial3D.new()
	mat.albedo_color = Color(0.55, 0.62, 0.85)
	mat.roughness = 0.6

	hips = Node3D.new()
	hips.name = "Hips"
	hips.rotation.x = deg_to_rad(90)  # lying down
	add_child(hips)

	body = MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.3, 0.18, 1.0)
	body.mesh = bm
	body.position = Vector3(0, 0.0, 0)
	body.material_override = mat
	hips.add_child(body)

	head = MeshInstance3D.new()
	var hm := SphereMesh.new()
	hm.radius = 0.12
	hm.height = 0.24
	head.mesh = hm
	head.position = Vector3(0, 0.12, 0.55)
	head.material_override = _skin()
	hips.add_child(head)

	arm = MeshInstance3D.new()
	var am := CylinderMesh.new()
	am.top_radius = 0.04
	am.bottom_radius = 0.04
	am.height = 0.4
	arm.mesh = am
	arm.position = Vector3(0.2, 0.05, 0.1)
	arm.rotation.z = deg_to_rad(30)
	arm.material_override = mat
	hips.add_child(arm)

	# blanket
	var blanket := MeshInstance3D.new()
	var blm := BoxMesh.new()
	blm.size = Vector3(0.34, 0.06, 0.7)
	blanket.mesh = blm
	blanket.position = Vector3(0, 0.12, -0.15)
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(0.7, 0.75, 0.9)
	blanket.material_override = bmat
	hips.add_child(blanket)


func _skin() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.95, 0.8, 0.7)
	m.roughness = 0.5
	return m


func _process(delta: float) -> void:
	_bob_phase += delta * _breath_speed
	if hips != null:
		hips.position.y = sin(_bob_phase * 2.0) * 0.008
		head.position.z = 0.55 + sin(_bob_phase * 1.7) * 0.006
	# desaturation via material color tint
	if mat != null:
		var t := desat_amount
		mat.albedo_color = Color(0.55 + 0.1 * t, 0.62 - 0.2 * t, 0.85 - 0.25 * t)


func play_idle() -> void:
	status = "waiting"


func play_react() -> void:
	status = "waiting"


func play_treat() -> void:
	status = "treating"


func play_treated() -> void:
	status = "treated"


func play_dead(reduced_motion: bool = false) -> void:
	status = "dead"
	set_desat(0.85)


func set_desat(v: float) -> void:
	desat_amount = v
