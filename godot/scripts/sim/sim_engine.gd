class_name SimEngine
extends RefCounted
## Ward 4 authoritative simulation.
##
## Pure, deterministic, serialisable state. No scene, input or storage access.
## One shared shift clock drives walking, treatment and patient deadlines.
## All times are in seconds from the start of the current shift.

const SHIFT_DURATION := 59.0
const TREATMENT_DURATION := 8.0
const EARLY_DEADLINE := 10.0
const LATE_DEADLINE := 25.0

## Simulation sub-step. Keeps results consistent across frame rates.
const MAX_STEP := 0.02
const EPS := 1e-9
const SCHEMA := 1

const PHASES := ["title", "preshift", "active", "result", "ending"]


static func new_game(run_id: int = 0) -> Dictionary:
	return {
		"schema": SCHEMA,
		"phase": "title",
		"round": 1,
		"cleared_rounds": 0,
		"run_id": run_id,
		"seed": 0,
		"assignments": [],
		"shift": null,
		"paused": false,
		"alert": null,
	}


## Start a fresh run at shift 1, pre-shift (room frozen).
## `seed_value` < 0 requests a new random seed; pass the saved seed to replay
## the same patient/bed assignment (Retry).
static func start_run(previous = null, seed_value: int = -1) -> Dictionary:
	var run_id: int = int(previous.get("run_id", 0)) + 1 if previous != null else 1
	var s: int = seed_value
	if s < 0:
		var rng := RandomNumberGenerator.new()
		rng.randomize()
		s = rng.randi() & 0x7fffffff
	if s == 0:
		s = 1
	var assignments: Array = CastData.make_assignments(s)
	return {
		"schema": SCHEMA,
		"phase": "preshift",
		"round": 1,
		"cleared_rounds": 0,
		"run_id": run_id,
		"seed": s,
		"assignments": assignments,
		"shift": _create_shift(1, assignments[0]),
		"paused": false,
		"alert": null,
	}


## Leave a finished/active run and show the title screen.
static func to_title(previous = null) -> Dictionary:
	var run_id: int = int(previous.get("run_id", 0)) if previous != null else 0
	return new_game(run_id)


## Retry / Restart run: reset the whole run to shift 1 with the same seed so
## the same patients wait in the same beds (reproducible attempts).
static func retry_run(state: Dictionary) -> Dictionary:
	var s: int = int(state.get("seed", 0))
	return start_run(state, s)


static func _create_shift(round_num: int, shift_assignment: Array) -> Dictionary:
	var amap: Dictionary = CastData.assignment_map(shift_assignment)
	var patients := []
	for bed in CastData.BED_IDS:
		var pid: String = amap[bed]
		patients.append({
			"id": pid,
			"bed": bed,
			"status": "waiting",
			"treatment_elapsed": 0.0,
			"selected": false,
		})
	return {
		"round": round_num,
		"elapsed": 0.0,
		"time_left": SHIFT_DURATION,
		"patients": patients,
		"interaction": "idle",
		"destination_bed": "",
		"travel": null,
		"nurse": {"x": CastData.HOME.x, "y": CastData.HOME.y, "facing": "left", "at": "home"},
		"deaths": [],
		"alert": null,
		"result": null,
	}


## Start the 59-second clock. Only valid from the pre-shift screen.
static func begin_shift(state: Dictionary) -> bool:
	if state.get("phase", "") != "preshift" or state.get("shift", null) == null:
		return false
	var shift: Dictionary = state["shift"]
	for p in shift["patients"]:
		if p["status"] != "waiting":
			return false
	state["phase"] = "active"
	state["paused"] = false
	state["alert"] = null
	shift["alert"] = null
	return true


static func set_paused(state: Dictionary, paused: bool) -> void:
	if state.get("phase", "") in ["active", "preshift"]:
		state["paused"] = paused


static func _build_travel(from_point: Vector2, from_node: String, to_bed: String) -> Dictionary:
	var points: Array = CastData.find_path(from_node, to_bed)
	points[0] = from_point
	var length: float = CastData.polyline_length(points)
	return {"points": points, "length": length, "elapsed": 0.0, "duration": length / CastData.SPEED}


static func _patient_by_bed(shift: Dictionary, bed: String) -> Dictionary:
	for p in shift["patients"]:
		if p["bed"] == bed:
			return p
	return {}


## Select a patient/bed. Ignored while paused, before start, after the round
## ends, or while the nurse is already walking or treating.
static func select_bed(state: Dictionary, bed: String) -> Array:
	var events: Array = []
	if state.get("phase", "") != "active" or state.get("paused", false):
		return events
	var shift = state.get("shift", null)
	if shift == null or shift["interaction"] != "idle" or shift["result"] != null:
		return events
	if not CastData.BED_IDS.has(bed):
		return events
	var patient: Dictionary = _patient_by_bed(shift, bed)
	if patient.is_empty() or patient["status"] != "waiting":
		return events
	var nurse: Dictionary = shift["nurse"]
	var at: String = nurse["at"]
	var from_node: String = "H" if at == "home" else at
	var from_point: Vector2 = CastData.HOME if at == "home" else CastData.STANDS[at]
	var travel: Dictionary = _build_travel(from_point, from_node, bed)
	var first: Vector2 = travel["points"][1] if travel["points"].size() > 1 else CastData.STANDS[bed]
	nurse["x"] = from_point.x
	nurse["y"] = from_point.y
	nurse["facing"] = "left" if first.x < from_point.x else "right"
	shift["travel"] = travel
	shift["interaction"] = "walking"
	shift["destination_bed"] = bed
	for p in shift["patients"]:
		p["selected"] = (p["bed"] == bed)
	events.append({"type": "select", "bed": bed, "patient_id": patient["id"]})
	return events


static func _finish_shift(state: Dictionary, events: Array) -> void:
	var shift: Dictionary = state["shift"]
	var deaths: Array = []
	for p in shift["patients"]:
		if p["status"] == "dead":
			deaths.append(p["id"])
	var untreated: Array = []
	for p in shift["patients"]:
		if p["status"] == "waiting" or p["status"] == "treating":
			untreated.append(p["id"])
	var messages: Array = []
	for id in deaths:
		messages.append("Patient %s is dead." % CastData.get_patient(id)["name"])
	for id in untreated:
		messages.append("Shift over. %s was not treated." % CastData.get_patient(id)["name"])
	var outcome: String = "clear" if deaths.is_empty() and untreated.is_empty() else "loss"
	shift["interaction"] = "idle"
	shift["travel"] = null
	shift["destination_bed"] = ""
	for p in shift["patients"]:
		p["selected"] = false
	shift["result"] = {"outcome": outcome, "deaths": deaths, "untreated": untreated, "messages": messages}
	state["phase"] = "result"
	state["paused"] = false
	if outcome == "clear":
		state["cleared_rounds"] = int(shift["round"])
		events.append({"type": "shift_clear", "round": int(shift["round"])})
	else:
		events.append({"type": "shift_loss", "round": int(shift["round"]), "deaths": deaths, "untreated": untreated})


## One fixed sub-step. Returns false when the step ends at a wait-for-input
## boundary (treatment finished or result) and any leftover time must be dropped.
static func _advance(state: Dictionary, step: float, events: Array) -> bool:
	var shift: Dictionary = state["shift"]
	var step_start: float = shift["elapsed"]
	shift["elapsed"] = step_start + step
	shift["time_left"] = maxf(0.0, SHIFT_DURATION - float(shift["elapsed"]))

	# 1. Walking: advance along the corridor path and detect the exact arrival
	#    time inside this step so deadline boundaries resolve precisely.
	var arrived := false
	var arrival_time: float = INF
	var arrived_bed := ""
	if shift["interaction"] == "walking" and shift["travel"] != null:
		var travel: Dictionary = shift["travel"]
		var nurse: Dictionary = shift["nurse"]
		var remaining_before: float = maxf(0.0, float(travel["duration"]) - float(travel["elapsed"]))
		travel["elapsed"] = float(travel["elapsed"]) + step
		var pos: Vector2 = CastData.point_along(travel["points"], minf(float(travel["elapsed"]), float(travel["duration"])) * CastData.SPEED)
		if absf(pos.x - float(nurse["x"])) > 0.01:
			nurse["facing"] = "left" if pos.x < float(nurse["x"]) else "right"
		nurse["x"] = pos.x
		nurse["y"] = pos.y
		if float(travel["elapsed"]) >= float(travel["duration"]) - EPS:
			arrived = true
			arrival_time = step_start + remaining_before
			arrived_bed = shift["destination_bed"]

	# 2. Deadlines. Arriving exactly on the deadline is in time; arriving after
	#    it is too late. A patient already being treated is safe.
	for p in shift["patients"]:
		if p["status"] != "waiting":
			continue
		var def: Dictionary = CastData.get_patient(p["id"])
		if def["limit"] == null:
			continue
		var limit: float = float(def["limit"])
		if float(shift["elapsed"]) <= limit + EPS:
			continue
		if arrived and p["bed"] == arrived_bed and arrival_time <= limit + EPS:
			continue
		p["status"] = "dead"
		p["selected"] = false
		shift["deaths"].append(p["id"])
		var text: String = "Patient %s is dead." % def["name"]
		shift["alert"] = text
		state["alert"] = text
		events.append({"type": "death", "bed": p["bed"], "patient_id": p["id"], "text": text})

	# 3. Arrival starts treatment at the exact arrival time if the patient is
	#    still waiting and alive.
	var just_started := false
	if arrived and arrived_bed != "":
		var dest: String = arrived_bed
		var patient: Dictionary = _patient_by_bed(shift, dest)
		var stand: Vector2 = CastData.STANDS[dest]
		var nurse2: Dictionary = shift["nurse"]
		nurse2["x"] = stand.x
		nurse2["y"] = stand.y
		nurse2["at"] = dest
		shift["nurse"] = nurse2
		shift["travel"] = null
		if patient["status"] == "waiting":
			patient["status"] = "treating"
			patient["selected"] = false
			patient["treatment_elapsed"] = maxf(0.0, float(shift["elapsed"]) - arrival_time)
			shift["interaction"] = "treating"
			just_started = true
			events.append({"type": "arrive", "bed": dest, "patient_id": patient["id"]})
			events.append({"type": "treat_start", "bed": dest, "patient_id": patient["id"]})
		else:
			shift["interaction"] = "idle"
			shift["destination_bed"] = ""
			patient["selected"] = false

	# 4. Treatment progress. Cannot be cancelled. Completion inside a step
	#    resolves at the exact instant (unused step remainder is dropped).
	if shift["interaction"] == "treating":
		var dest2: String = shift["destination_bed"]
		var patient2: Dictionary = _patient_by_bed(shift, dest2)
		if just_started:
			pass
		elif float(patient2["treatment_elapsed"]) + step >= TREATMENT_DURATION - EPS:
			var offset: float = maxf(0.0, TREATMENT_DURATION - float(patient2["treatment_elapsed"]))
			shift["elapsed"] = step_start + minf(offset, step)
			shift["time_left"] = maxf(0.0, SHIFT_DURATION - float(shift["elapsed"]))
			patient2["treatment_elapsed"] = TREATMENT_DURATION
		else:
			patient2["treatment_elapsed"] = float(patient2["treatment_elapsed"]) + step
		if float(patient2["treatment_elapsed"]) >= TREATMENT_DURATION - EPS:
			patient2["treatment_elapsed"] = TREATMENT_DURATION
			patient2["status"] = "treated"
			patient2["selected"] = false
			shift["interaction"] = "idle"
			shift["destination_bed"] = ""
			events.append({"type": "treat_done", "bed": dest2, "patient_id": patient2["id"]})
			if _all_resolved(shift):
				_finish_shift(state, events)
			return false

	# 5. End conditions: all resolved (clear or loss), then clock at zero.
	if _all_resolved(shift):
		_finish_shift(state, events)
		return false
	if float(shift["elapsed"]) >= SHIFT_DURATION - EPS:
		shift["elapsed"] = SHIFT_DURATION
		shift["time_left"] = 0.0
		for p in shift["patients"]:
			if p["status"] == "waiting" or p["status"] == "treating":
				var text2: String = "Shift over. %s was not treated." % CastData.get_patient(p["id"])["name"]
				if state["alert"] == null:
					state["alert"] = text2
				events.append({"type": "timeout", "bed": p["bed"], "patient_id": p["id"], "text": text2})
		_finish_shift(state, events)
		return false
	return true


static func _all_resolved(shift: Dictionary) -> bool:
	for p in shift["patients"]:
		if p["status"] != "treated" and p["status"] != "dead":
			return false
	return true


## Advance the simulation by dt seconds. Ignored unless a shift is active and
## not paused. Large dt values are split into fixed sub-steps.
static func advance(state: Dictionary, dt: float) -> Array:
	var events: Array = []
	if state.get("phase", "") != "active" or state.get("paused", false) or state.get("shift", null) == null:
		return events
	if not (dt > 0.0):
		return events
	var remaining: float = dt
	while remaining > EPS and state["phase"] == "active":
		var step: float = minf(remaining, MAX_STEP)
		remaining -= step
		var keep_going: bool = _advance(state, step, events)
		if not keep_going:
			break
	return events


## After a cleared shift: Continue goes to the next pre-shift screen or ending.
static func continue_from_result(state: Dictionary) -> bool:
	if state.get("phase", "") != "result" or state.get("shift", null) == null:
		return false
	var shift: Dictionary = state["shift"]
	if shift["result"] == null or shift["result"]["outcome"] != "clear":
		return false
	if int(shift["round"]) == 3:
		if int(state["cleared_rounds"]) < 3:
			return false
		state["phase"] = "ending"
		state["paused"] = false
		state["alert"] = null
		return true
	var next_round: int = int(shift["round"]) + 1
	state["round"] = next_round
	state["shift"] = _create_shift(next_round, state["assignments"][next_round - 1])
	state["phase"] = "preshift"
	state["paused"] = false
	state["alert"] = null
	return true


static func selected_patient(state: Dictionary) -> Dictionary:
	var shift = state.get("shift", null)
	if shift == null:
		return {}
	for p in shift["patients"]:
		if p["selected"]:
			return p
	return {}


static func format_clock(seconds: float) -> String:
	var whole: int = int(maxf(0.0, ceilf(seconds - 1e-6)))
	whole = mini(59, whole)
	return "0:%02d" % whole
