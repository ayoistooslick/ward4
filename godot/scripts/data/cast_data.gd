class_name CastData
extends RefCounted
## Ward 4 cast, room geometry and run assignment data.
##
## `form` is the ONLY patient text shown before a shift starts. `truth`,
## `look` and `limit` are internal design data and must never reach the UI.
## Each round keeps its four original patients; their beds (and therefore
## their positions in the room) are shuffled per run from the recorded seed.

const BED_IDS: Array[String] = ["A", "B", "C", "D"]
const WORLD_SIZE := Vector2(1280, 720)
const FLOOR_TOP := 150

## Nurse home / nurse-station spot.
const HOME := Vector2(1000, 215)
## Logical walking speed in pixels per second (tuned with tests).
const SPEED := 340.0

## Where the nurse stands while treating each bed.
const STANDS := {
	"A": Vector2(475, 350),
	"B": Vector2(475, 628),
	"C": Vector2(740, 392),
	"D": Vector2(740, 684),
}

## Bed art placement (top-left, logical size 420 x 232) and click/tap rect.
const BED_ART_TOPLEFT := {
	"A": Vector2(38, 136),
	"B": Vector2(38, 437),
	"C": Vector2(532, 134),
	"D": Vector2(532, 439),
}
const BED_ART_SIZE := Vector2(420, 232)
const BED_RECTS := {
	"A": Rect2(45, 142, 410, 224),
	"B": Rect2(45, 440, 410, 226),
	"C": Rect2(535, 140, 415, 226),
	"D": Rect2(535, 442, 415, 226),
}

const NAV := {
	"H": Vector2(1000, 215),
	"R1": Vector2(988, 392),
	"R2": Vector2(988, 684),
	"V2": Vector2(475, 392),
	"V3": Vector2(475, 684),
	"A": Vector2(475, 350),
	"B": Vector2(475, 628),
	"C": Vector2(740, 392),
	"D": Vector2(740, 684),
}

## Free-floor corridor edges. Every segment stays clear of all four bed rectangles.
const EDGES := [
	["H", "R1"], ["R1", "R2"], ["R1", "V2"], ["R1", "C"], ["R2", "V3"], ["R2", "D"],
	["V2", "V3"], ["V2", "A"], ["V2", "B"], ["V2", "C"], ["V3", "B"], ["V3", "D"],
]

## The twelve original patients. Deadlines stay attached to the patient.
const PATIENTS := [
	# ── Shift 1 ──────────────────────────────────────────────────────────
	{
		"id": "paul", "name": "Paul", "age": 47, "round": 1, "bed": "A",
		"form": "He says his chest feels tight.",
		"truth": "Heart attack", "look": "Hands on chest, but quiet, small movements",
		"limit": 10, "style": "quiet", "motion": {"breath": 1.5, "rate": 0.36, "sway": 0.5, "head": 1.0, "shake": 0.4},
	},
	{
		"id": "ivan", "name": "Ivan", "age": 19, "round": 1, "bed": "B",
		"form": "There is something on his leg.",
		"truth": "Venomous bite, snake still on the leg", "look": "Snake clamped on the calf, ugly and obvious",
		"limit": 25, "style": "panic", "motion": {"breath": 2.0, "rate": 0.5, "sway": 2.0, "head": 2.6, "shake": 1.2},
	},
	{
		"id": "sophie", "name": "Sophie", "age": 33, "round": 1, "bed": "C",
		"form": "Everything hurts.",
		"truth": "Severe pain, not fatal this hour", "look": "Thrashing, looks the worst in the room",
		"limit": null, "style": "thrash", "motion": {"breath": 2.6, "rate": 0.7, "sway": 3.6, "head": 4.5, "shake": 2.4},
	},
	{
		"id": "derek", "name": "Derek", "age": 26, "round": 1, "bed": "D",
		"form": "He cannot stop coughing.",
		"truth": "Malaria", "look": "Red face, loud cough, looks sicker than Paul",
		"limit": null, "style": "cough", "motion": {"breath": 2.4, "rate": 0.72, "sway": 1.4, "head": 2.2, "shake": 1.6},
	},
	# ── Shift 2 ──────────────────────────────────────────────────────────
	{
		"id": "ellen", "name": "Ellen", "age": 54, "round": 2, "bed": "A",
		"form": "She says she is only sleepy.",
		"truth": "Stroke", "look": "Still. One side of the mouth slightly down. One arm limp on the sheet. Quietest person in the room.",
		"limit": 10, "style": "still", "motion": {"breath": 0.8, "rate": 0.26, "sway": 0.2, "head": 0.5, "shake": 0.0},
	},
	{
		"id": "noah", "name": "Noah", "age": 16, "round": 2, "bed": "B",
		"form": "His face is swelling.",
		"truth": "Anaphylaxis", "look": "Puffed face, red welts, frightened. Obvious.",
		"limit": 25, "style": "wince", "motion": {"breath": 2.2, "rate": 0.82, "sway": 1.8, "head": 2.0, "shake": 2.2},
	},
	{
		"id": "claire", "name": "Claire", "age": 28, "round": 2, "bed": "C",
		"form": "My chest. I can't breathe.",
		"truth": "Panic attack", "look": "Gasping, sitting up, clutching her chest. Loud and visibly distressed.",
		"limit": null, "style": "gasp", "motion": {"breath": 3.8, "rate": 1.05, "sway": 2.2, "head": 3.0, "shake": 1.4},
	},
	{
		"id": "marcus", "name": "Marcus", "age": 41, "round": 2, "bed": "D",
		"form": "He says his stomach is bothering him.",
		"truth": "Severe stomach illness, not fatal during this shift", "look": "Curled slightly on his side, uncomfortable but comparatively quiet.",
		"limit": null, "style": "curl", "motion": {"breath": 1.6, "rate": 0.4, "sway": 1.8, "head": 1.6, "shake": 0.6},
	},
	# ── Shift 3 ──────────────────────────────────────────────────────────
	{
		"id": "grace", "name": "Grace", "age": 62, "round": 3, "bed": "A",
		"form": "She keeps saying her head feels strange.",
		"truth": "Brain bleed", "look": "Quiet, pale, one hand resting against her temple. Her expression is subdued rather than dramatic.",
		"limit": 10, "style": "still", "motion": {"breath": 0.9, "rate": 0.28, "sway": 0.3, "head": 0.8, "shake": 0.0},
	},
	{
		"id": "leo", "name": "Leo", "age": 23, "round": 3, "bed": "B",
		"form": "He says he cannot get enough air.",
		"truth": "Severe asthma attack", "look": "Upright, visibly working to breathe, frightened and noisy.",
		"limit": 25, "style": "gasp", "motion": {"breath": 3.2, "rate": 0.95, "sway": 1.6, "head": 3.0, "shake": 1.2},
	},
	{
		"id": "amara", "name": "Amara", "age": 35, "round": 3, "bed": "C",
		"form": "She feels sick and dizzy.",
		"truth": "Dehydration, not fatal during this shift", "look": "Slumped against the pillow, tired, occasionally raising a hand.",
		"limit": null, "style": "quiet", "motion": {"breath": 1.8, "rate": 0.34, "sway": 1.4, "head": 3.0, "shake": 0.4},
	},
	{
		"id": "ben", "name": "Ben", "age": 30, "round": 3, "bed": "D",
		"form": "His arm is hurting badly.",
		"truth": "Fracture, not fatal during this shift", "look": "Holding one arm close to his body, wincing and calling for help.",
		"limit": null, "style": "wince", "motion": {"breath": 1.8, "rate": 0.46, "sway": 1.4, "head": 2.2, "shake": 1.0},
	},
]

static var _by_id: Dictionary = {}
static var _adj: Dictionary = {}


static func _ensure() -> void:
	if not _by_id.is_empty():
		return
	for p in PATIENTS:
		_by_id[p["id"]] = p
	for n in NAV.keys():
		_adj[n] = []
	for e in EDGES:
		var a: String = e[0]
		var b: String = e[1]
		var length: float = (NAV[a] as Vector2).distance_to(NAV[b])
		_adj[a].append({"to": b, "len": length})
		_adj[b].append({"to": a, "len": length})


static func get_patient(id: String) -> Dictionary:
	_ensure()
	if not _by_id.has(id):
		push_error("Unknown patient %s" % id)
		return {}
	return _by_id[id]


static func round_patients(round_num: int) -> Array:
	var out := []
	for p in PATIENTS:
		if int(p["round"]) == round_num:
			out.append(p)
	return out


static func all_ids() -> Array:
	var out := []
	for p in PATIENTS:
		out.append(p["id"])
	return out


## Build deterministic per-run bed assignments for all three shifts.
## Returns: [ [ {bed, patient_id}, ... 4 ], ..., ... ] for shifts 1..3.
static func make_assignments(seed_value: int) -> Array:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("ward4-run-%d" % seed_value) ^ (seed_value * 2654435761 & 0x7fffffff)
	var assignments := []
	for r in [1, 2, 3]:
		var ids := []
		for p in round_patients(r):
			ids.append(p["id"])
		# Fisher-Yates shuffle of patients into beds A..D.
		for i in range(ids.size() - 1, 0, -1):
			var j := rng.randi_range(0, i)
			var tmp = ids[i]
			ids[i] = ids[j]
			ids[j] = tmp
		var shift := []
		for i in 4:
			shift.append({"bed": BED_IDS[i], "patient_id": ids[i]})
		assignments.append(shift)
	return assignments


static func assignment_map(shift_assignment: Array) -> Dictionary:
	var out := {}
	for a in shift_assignment:
		out[a["bed"]] = a["patient_id"]
	return out


static func _dist(a: Vector2, b: Vector2) -> float:
	return a.distance_to(b)


## Dijkstra on the small corridor graph; returns a simplified polyline Array[Vector2].
static func find_path(from_node: String, to_node: String) -> Array:
	_ensure()
	if from_node == to_node:
		return [NAV[to_node]]
	var nodes: Array = NAV.keys()
	var d := {}
	var prev := {}
	var done := {}
	for n in nodes:
		d[n] = INF
	d[from_node] = 0.0
	while true:
		var cur = null
		var best: float = INF
		for n in nodes:
			if not done.has(n) and float(d[n]) < best:
				best = float(d[n])
				cur = n
		if cur == null or cur == to_node:
			break
		done[cur] = true
		for edge in _adj[cur]:
			var to: String = edge["to"]
			if done.has(to):
				continue
			var alt: float = float(d[cur]) + float(edge["len"])
			if alt < float(d[to]) - 1e-9:
				d[to] = alt
				prev[to] = cur
	var out: Array = []
	var c = to_node
	while c != null:
		out.push_front(NAV[c])
		c = prev.get(c, null)
	assert(out.size() > 0 and out[0] == NAV[from_node])
	return _simplify(out)


static func _simplify(points: Array) -> Array:
	if points.size() <= 2:
		return points
	var out: Array = [points[0]]
	for i in range(1, points.size() - 1):
		var a: Vector2 = out[out.size() - 1]
		var b: Vector2 = points[i]
		var c: Vector2 = points[i + 1]
		var cross: float = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
		if absf(cross) > 0.5:
			out.append(b)
	out.append(points[points.size() - 1])
	return out


static func polyline_length(points: Array) -> float:
	var length := 0.0
	for i in range(1, points.size()):
		length += _dist(points[i - 1], points[i])
	return length


static func point_along(points: Array, travelled: float) -> Vector2:
	if points.is_empty():
		return Vector2.ZERO
	if points.size() == 1:
		return points[0]
	var remain: float = maxf(0.0, travelled)
	for i in range(1, points.size()):
		var a: Vector2 = points[i - 1]
		var b: Vector2 = points[i]
		var seg: float = _dist(a, b)
		if remain <= seg or i == points.size() - 1:
			var k: float = 1.0 if seg <= 0.0 else clampf(remain / seg, 0.0, 1.0)
			return Vector2(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k)
		remain -= seg
	return points[points.size() - 1]


## Segment/rect intersection (Liang-Barsky); used by tests to prove corridors stay clear of beds.
static func segment_intersects_rect(a: Vector2, b: Vector2, rect: Rect2, pad: float = 0.0) -> bool:
	var min_x: float = rect.position.x - pad
	var max_x: float = rect.position.x + rect.size.x + pad
	var min_y: float = rect.position.y - pad
	var max_y: float = rect.position.y + rect.size.y + pad
	var t0 := 0.0
	var t1 := 1.0
	var dx: float = b.x - a.x
	var dy: float = b.y - a.y
	var p := [-dx, dx, -dy, dy]
	var q := [a.x - min_x, max_x - a.x, a.y - min_y, max_y - a.y]
	for i in 4:
		if absf(p[i]) < 1e-12:
			if q[i] < 0.0:
				return false
		else:
			var r: float = q[i] / p[i]
			if p[i] < 0.0:
				if r > t1:
					return false
				if r > t0:
					t0 = r
			else:
				if r < t0:
					return false
				if r < t1:
					t1 = r
	return t0 <= t1
