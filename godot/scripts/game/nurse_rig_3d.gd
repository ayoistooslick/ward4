class_name NurseRig3D
extends CharacterBody3D
## 3D nurse presentation. Composed from primitive meshes with authored
## materials and procedural secondary motion. Mirrors the 2D NurseRig public
## surface (perform, tick, position) so Ward3D can drive it unchanged.

const SCALE_2D := 0.01

var current_anim := "idle"
var _state := "idle"
var _walk_dir := Vector3.ZERO
var _bob_phase := 0.0
var _blink_timer := 2.0
var _blink_left := 0.0
var _parts: Dictionary = {}

var skin_mat: StandardMaterial3D
var coat_mat: StandardMaterial3D
var magenta_mat: StandardMaterial3D
var skirt_mat: StandardMaterial3D
var hair_mat: StandardMaterial3D
var shoe_mat: StandardMaterial3D
var clip_mat: StandardMaterial3D

var hips: Node3D
var torso: MeshInstance3D
var head: MeshInstance3D
var hair: MeshInstance3D
var arm_l: Node3D
var arm_r: Node3D
var leg_l: Node3D
var leg_r: Node3D


func _ready() -> void:
	_build_materials()
	_build_body()


func _build_materials() -> void:
	skin_mat = _mat(Color(0.96, 0.82, 0.72), 0.15, 0.35)
	coat_mat = _mat(Color(0.96, 0.97, 0.99), 0.05, 0.4)
	magenta_mat = _mat(Color(0.85, 0.22, 0.55), 0.12, 0.45)
	skirt_mat = _mat(Color(0.22, 0.24, 0.28), 0.1, 0.4)
	hair_mat = _mat(Color(0.42, 0.22, 0.12), 0.2, 0.5)
	shoe_mat = _mat(Color(0.92, 0.92, 0.94), 0.2, 0.4)
	clip_mat = _mat(Color(0.55, 0.5, 0.4), 0.3, 0.3)


func _mat(color: Color, rough: float, spec: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	m.metallic_specular = spec
	m.shading_mode = BaseMaterial3D.SHADING_MODE_PER_PIXEL
	return m


func _build_body() -> void:
	# Collision for CharacterBody3D.
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.25
	cap.height = 1.6
	col.shape = cap
	col.position = Vector3(0, 0.8, 0)
	add_child(col)

	hips = Node3D.new()
	hips.name = "Hips"
	hips.position = Vector3(0, 0.9, 0)
	add_child(hips)

	# Skirt (lower body)
	var skirt := MeshInstance3D.new()
	var skirt_mesh := CylinderMesh.new()
	skirt_mesh.top_radius = 0.26
	skirt_mesh.bottom_radius = 0.32
	skirt_mesh.height = 0.45
	skirt.mesh = skirt_mesh
	skirt.position = Vector3(0, -0.2, 0)
	skirt.material_override = skirt_mat
	hips.add_child(skirt)

	# Torso / coat
	torso = MeshInstance3D.new()
	var torso_mesh := BoxMesh.new()
	torso_mesh.size = Vector3(0.46, 0.55, 0.26)
	torso.mesh = torso_mesh
	torso.position = Vector3(0, 0.3, 0)
	torso.material_override = coat_mat
	hips.add_child(torso)

	# Magenta top under coat (visible as a band)
	var top := MeshInstance3D.new()
	var top_mesh := BoxMesh.new()
	top_mesh.size = Vector3(0.44, 0.18, 0.27)
	top.mesh = top_mesh
	top.position = Vector3(0, 0.45, 0)
	top.material_override = magenta_mat
	hips.add_child(top)

	# Head
	head = MeshInstance3D.new()
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.17
	head_mesh.height = 0.34
	head.mesh = head_mesh
	head.position = Vector3(0, 0.72, 0)
	head.material_override = skin_mat
	hips.add_child(head)

	# Hair (auburn bob) - several spheres
	hair = MeshInstance3D.new()
	var hair_mesh := SphereMesh.new()
	hair_mesh.radius = 0.19
	hair_mesh.height = 0.3
	hair.mesh = hair_mesh
	hair.position = Vector3(0, 0.78, -0.05)
	hair.scale = Vector3(1.05, 0.9, 1.05)
	hair.material_override = hair_mat
	hips.add_child(hair)
	var hair_side := MeshInstance3D.new()
	var hs := SphereMesh.new()
	hs.radius = 0.12
	hs.height = 0.22
	hair_side.mesh = hs
	hair_side.position = Vector3(0.16, 0.72, 0.05)
	hair_side.material_override = hair_mat
	hips.add_child(hair_side)
	var hair_side2 := MeshInstance3D.new()
	hair_side2.mesh = hs
	hair_side2.position = Vector3(-0.16, 0.72, 0.05)
	hair_side2.material_override = hair_mat
	hips.add_child(hair_side2)

	# Eyes (small dark spheres)
	for sx in [-0.06, 0.06]:
		var eye := MeshInstance3D.new()
		var em := SphereMesh.new()
		em.radius = 0.025
		em.height = 0.05
		eye.mesh = em
		eye.position = Vector3(sx, 0.74, 0.15)
		eye.material_override = _mat(Color(0.15, 0.35, 0.85), 0.05, 0.6)
		hips.add_child(eye)

	# Arms
	arm_l = Node3D.new()
	arm_l.name = "ArmL"
	arm_l.position = Vector3(-0.26, 0.5, 0)
	hips.add_child(arm_l)
	var al := MeshInstance3D.new()
	var alm := CylinderMesh.new()
	alm.top_radius = 0.06
	alm.bottom_radius = 0.05
	alm.height = 0.4
	al.mesh = alm
	al.position = Vector3(0, -0.2, 0)
	al.material_override = coat_mat
	arm_l.add_child(al)

	arm_r = Node3D.new()
	arm_r.name = "ArmR"
	arm_r.position = Vector3(0.26, 0.5, 0)
	hips.add_child(arm_r)
	var ar := MeshInstance3D.new()
	ar.mesh = alm
	ar.position = Vector3(0, -0.2, 0)
	ar.material_override = coat_mat
	arm_r.add_child(ar)

	# Clipboard in right hand
	var clip := MeshInstance3D.new()
	var clm := BoxMesh.new()
	clm.size = Vector3(0.18, 0.24, 0.02)
	clip.mesh = clm
	clip.position = Vector3(0.05, -0.35, 0.12)
	clip.material_override = clip_mat
	arm_r.add_child(clip)

	# Legs
	leg_l = Node3D.new()
	leg_l.name = "LegL"
	leg_l.position = Vector3(-0.1, 0.0, 0)
	hips.add_child(leg_l)
	var ll := MeshInstance3D.new()
	var llm := CylinderMesh.new()
	llm.top_radius = 0.07
	llm.bottom_radius = 0.06
	llm.height = 0.5
	ll.mesh = llm
	ll.position = Vector3(0, -0.25, 0)
	ll.material_override = skirt_mat
	leg_l.add_child(ll)
	var shoe_l := MeshInstance3D.new()
	var slm := BoxMesh.new()
	slm.size = Vector3(0.12, 0.06, 0.18)
	shoe_l.mesh = slm
	shoe_l.position = Vector3(0, -0.5, 0.04)
	shoe_l.material_override = shoe_mat
	leg_l.add_child(shoe_l)

	leg_r = Node3D.new()
	leg_r.name = "LegR"
	leg_r.position = Vector3(0.1, 0.0, 0)
	hips.add_child(leg_r)
	var lr := MeshInstance3D.new()
	lr.mesh = llm
	lr.position = Vector3(0, -0.25, 0)
	lr.material_override = skirt_mat
	leg_r.add_child(lr)
	var shoe_r := MeshInstance3D.new()
	shoe_r.mesh = slm
	shoe_r.position = Vector3(0, -0.5, 0.04)
	shoe_r.material_override = shoe_mat
	leg_r.add_child(shoe_r)


func perform(mode: String, dir: Vector2 = Vector2.ZERO) -> void:
	# Accept the 2D-style signature; convert dir to 3D internally.
	var d3 := Vector3(dir.x, 0, dir.y)
	match mode:
		"walk":
			_state = "walk"
			_walk_dir = d3
			current_anim = "walk"
		"treat_left", "treat_up", "treat":
			_state = "treat"
			current_anim = "treat"
		"thumbs_up":
			_state = "thumbs"
			current_anim = "thumbs_up"
		"happy":
			_state = "happy"
			current_anim = "happy"
		"concerned":
			_state = "concerned"
			current_anim = "concerned"
		"idle":
			_state = "idle"
			current_anim = "idle"
		_:
			_state = "idle"
			current_anim = "idle"
	# Face movement direction (yaw).
	if _state == "walk" and _walk_dir.length() > 0.01:
		var yaw := atan2(_walk_dir.x, _walk_dir.z)
		rotation.y = yaw


func tick(delta: float) -> void:
	_bob_phase += delta
	match _state:
		"walk":
			var bob := sin(_bob_phase * 8.0) * 0.04
			hips.position.y = 0.9 + bob
			# arm swing
			arm_l.rotation.x = sin(_bob_phase * 8.0) * 0.5
			arm_r.rotation.x = -sin(_bob_phase * 8.0) * 0.5
			leg_l.rotation.x = -sin(_bob_phase * 8.0) * 0.4
			leg_r.rotation.x = sin(_bob_phase * 8.0) * 0.4
		"treat":
			hips.position.y = 0.9 + sin(_bob_phase * 3.0) * 0.01
			arm_r.rotation.x = -1.2 + sin(_bob_phase * 2.0) * 0.15
			arm_l.rotation.x = 0.3
		"idle":
			hips.position.y = 0.9 + sin(_bob_phase * 1.5) * 0.015
			arm_l.rotation.x = 0.1
			arm_r.rotation.x = -0.1
			leg_l.rotation.x = 0.0
			leg_r.rotation.x = 0.0
		"thumbs":
			arm_r.rotation.x = -2.2
			hips.position.y = 0.9 + sin(_bob_phase * 4.0) * 0.02
		"happy":
			hips.position.y = 0.9 + abs(sin(_bob_phase * 4.0)) * 0.03
		"concerned":
			head.rotation.y = sin(_bob_phase * 6.0) * 0.15
		_:
			pass
	# hair secondary
	hair.rotation.z = sin(_bob_phase * 2.0) * 0.03
	hair.position.x = sin(_bob_phase * 1.3) * 0.01
