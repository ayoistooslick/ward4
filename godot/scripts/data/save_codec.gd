class_name SaveCodec
extends RefCounted
## Versioned save serialisation, strict validation and settings persistence.
##
## One encoder/decoder guards every load. Any inconsistency rejects the whole
## snapshot; the game never partially restores a session.

const SAVE_SCHEMA := 1
const SAVE_PATH := "user://ward4_save.json"
const SETTINGS_PATH := "user://ward4_settings.json"

const STATUSES := ["waiting", "treating", "treated", "dead"]
const INTERACTIONS := ["idle", "walking", "treating"]


# ── Serialisation ──────────────────────────────────────────────────────────
static func encode_state(state: Dictionary) -> Dictionary:
	var out: Dictionary = state.duplicate(true)
	if out.get("shift", null) != null and out["shift"].get("travel", null) != null:
		var travel: Dictionary = out["shift"]["travel"]
		var pts := []
		for p in travel["points"]:
			if p is Vector2:
				pts.append({"x": p.x, "y": p.y})
			else:
				pts.append(p)
		travel["points"] = pts
	return out


static func decode_state(raw: Dictionary) -> Dictionary:
	# Work on a deep copy so a failed validation can never leak partial state.
	var st: Dictionary = raw.duplicate(true)
	if st.get("shift", null) != null and st["shift"].get("travel", null) != null:
		var travel = st["shift"]["travel"]
		if travel is Dictionary and travel.get("points", null) is Array:
			var pts := []
			for p in travel["points"]:
				if p is Dictionary and p.has("x") and p.has("y"):
					pts.append(Vector2(float(p["x"]), float(p["y"])))
				else:
					return {"ok": false, "reason": "corrupt"}
			travel["points"] = pts
	# Normalise JSON numbers to ints where the schema requires integers.
	if st.has("round"):
		st["round"] = int(st["round"])
	if st.has("cleared_rounds"):
		st["cleared_rounds"] = int(st["cleared_rounds"])
	if st.has("run_id"):
		st["run_id"] = int(st["run_id"])
	if st.has("seed"):
		st["seed"] = int(st["seed"])
	if st.get("shift", null) is Dictionary:
		var sh: Dictionary = st["shift"]
		if sh.has("round"):
			sh["round"] = int(sh["round"])
		if sh.get("patients", null) is Array:
			for p in sh["patients"]:
				if p is Dictionary and p.get("treatment_elapsed", null) != null:
					p["treatment_elapsed"] = float(p["treatment_elapsed"])
	return {"ok": true, "state": st}


# ── Validation helpers ─────────────────────────────────────────────────────
static func _is_num(v) -> bool:
	return (v is float or v is int) and is_finite(float(v))


static func _is_int(v) -> bool:
	if v is int:
		return true
	if v is float:
		return is_finite(v) and v == floorf(v)
	return false


static func _valid_bed(v) -> bool:
	return v is String and CastData.BED_IDS.has(v)


static func validate_state(st: Dictionary) -> String:
	if not st.has("schema"):
		return "corrupt"
	if not _is_int(st["schema"]):
		return "corrupt"
	if int(st["schema"]) != SAVE_SCHEMA:
		return "version"
	if not (st.get("phase", null) is String) or not SimEngine.PHASES.has(st["phase"]):
		return "corrupt"
	var phase: String = st["phase"]
	if not _is_int(st.get("round", null)) or int(st["round"]) < 1 or int(st["round"]) > 3:
		return "corrupt"
	if not _is_int(st.get("cleared_rounds", null)) or int(st["cleared_rounds"]) < 0 or int(st["cleared_rounds"]) > 3:
		return "corrupt"
	if not _is_int(st.get("run_id", null)) or int(st["run_id"]) < 0:
		return "corrupt"
	if not _is_int(st.get("seed", null)):
		return "corrupt"
	if not (st.get("paused", null) is bool):
		return "corrupt"
	if not (st.get("alert", null) == null or st["alert"] is String):
		return "corrupt"
	if not (st.get("assignments", null) is Array) or st["assignments"].size() != 3:
		return "corrupt"
	# Assignments must be complete permutations of each shift's original cast.
	for r in 3:
		var a = st["assignments"][r]
		if not (a is Array) or a.size() != 4:
			return "corrupt"
		var beds := {}
		var ids := {}
		for entry in a:
			if not (entry is Dictionary):
				return "corrupt"
			if not _valid_bed(entry.get("bed", null)) or beds.has(entry["bed"]):
				return "corrupt"
			beds[entry["bed"]] = true
			var pid = entry.get("patient_id", null)
			if not (pid is String) or ids.has(pid):
				return "corrupt"
			ids[pid] = true
			var pdef: Dictionary = CastData.get_patient(pid)
			if pdef.is_empty() or int(pdef["round"]) != r + 1:
				return "corrupt"
		if beds.size() != 4 or ids.size() != 4:
			return "corrupt"
	if phase == "title":
		return "ok"

	var shift = st.get("shift", null)
	if not (shift is Dictionary):
		return "corrupt"
	var sh: Dictionary = shift
	if not _is_int(sh.get("round", null)) or int(sh["round"]) != int(st["round"]):
		return "corrupt"
	if phase == "ending" and int(st["cleared_rounds"]) != 3:
		return "corrupt"
	if not _is_num(sh.get("elapsed", null)) or float(sh["elapsed"]) < 0.0 or float(sh["elapsed"]) > SimEngine.SHIFT_DURATION + 1e-6:
		return "corrupt"
	if not _is_num(sh.get("time_left", null)) or float(sh["time_left"]) < -1e-6 or float(sh["time_left"]) > SimEngine.SHIFT_DURATION + 1e-6:
		return "corrupt"
	var expect_left: float = maxf(0.0, SimEngine.SHIFT_DURATION - float(sh["elapsed"]))
	if absf(float(sh["time_left"]) - expect_left) > 1e-4 and phase != "result":
		return "corrupt"
	if not (sh.get("interaction", null) is String) or not INTERACTIONS.has(sh["interaction"]):
		return "corrupt"
	if not (sh.get("destination_bed", null) is String):
		return "corrupt"
	if not (sh.get("patients", null) is Array) or sh["patients"].size() != 4:
		return "corrupt"
	# Patients must match this shift's assignment exactly, one per bed.
	var amap: Dictionary = CastData.assignment_map(st["assignments"][int(sh["round"]) - 1])
	var seen_beds := {}
	var treating_count := 0
	var dead_ids := {}
	for p in sh["patients"]:
		if not (p is Dictionary):
			return "corrupt"
		if not _valid_bed(p.get("bed", null)) or seen_beds.has(p["bed"]):
			return "corrupt"
		seen_beds[p["bed"]] = true
		if p.get("id", null) != amap[p["bed"]]:
			return "corrupt"
		if not (p.get("status", null) is String) or not STATUSES.has(p["status"]):
			return "corrupt"
		if not _is_num(p.get("treatment_elapsed", null)) or float(p["treatment_elapsed"]) < 0.0 or float(p["treatment_elapsed"]) > SimEngine.TREATMENT_DURATION + 1e-6:
			return "corrupt"
		if not (p.get("selected", null) is bool):
			return "corrupt"
		if p["status"] == "treating":
			treating_count += 1
		if p["status"] == "dead":
			dead_ids[p["id"]] = true
		if p["status"] == "waiting" and float(p["treatment_elapsed"]) > 1e-6:
			return "corrupt"
	if treating_count > 1:
		return "corrupt"
	# Deaths list must match dead patients.
	if not (sh.get("deaths", null) is Array):
		return "corrupt"
	if sh["deaths"].size() != dead_ids.size():
		return "corrupt"
	for d in sh["deaths"]:
		if not (d is String) or not dead_ids.has(d):
			return "corrupt"
	# Movement / treatment consistency.
	var interaction: String = sh["interaction"]
	var dest: String = sh["destination_bed"]
	var travel = sh.get("travel", null)
	if interaction == "walking":
		if not _valid_bed(dest) or not (travel is Dictionary):
			return "corrupt"
		var pts = travel.get("points", null)
		if not (pts is Array) or pts.size() < 2 or pts.size() > 12:
			return "corrupt"
		for pt in pts:
			if not (pt is Vector2) or absf(pt.x) > 5000.0 or absf(pt.y) > 5000.0:
				return "corrupt"
		if not _is_num(travel.get("length", null)) or float(travel["length"]) <= 0.0 or float(travel["length"]) > 4000.0:
			return "corrupt"
		if not _is_num(travel.get("duration", null)) or float(travel["duration"]) <= 0.0 or float(travel["duration"]) > 20.0:
			return "corrupt"
		if not _is_num(travel.get("elapsed", null)) or float(travel["elapsed"]) < 0.0 or float(travel["elapsed"]) > float(travel["duration"]) + 0.1:
			return "corrupt"
		var dp: Dictionary = {}
		for p in sh["patients"]:
			if p["bed"] == dest:
				dp = p
		if dp.get("status", "") != "waiting" and dp.get("status", "") != "dead":
			return "corrupt"
	elif interaction == "treating":
		if not _valid_bed(dest) or travel != null or treating_count != 1:
			return "corrupt"
		var tp: Dictionary = {}
		for p in sh["patients"]:
			if p["status"] == "treating":
				tp = p
		if tp.get("bed", "") != dest:
			return "corrupt"
	else:
		if dest != "" or travel != null or treating_count != 0:
			return "corrupt"
	# Nurse
	var nurse = sh.get("nurse", null)
	if not (nurse is Dictionary):
		return "corrupt"
	if not _is_num(nurse.get("x", null)) or not _is_num(nurse.get("y", null)):
		return "corrupt"
	if absf(float(nurse["x"])) > 5000.0 or absf(float(nurse["y"])) > 5000.0:
		return "corrupt"
	if not (nurse.get("facing", null) in ["left", "right"]):
		return "corrupt"
	if not (nurse.get("at", null) in ["home", "A", "B", "C", "D"]):
		return "corrupt"
	# Alert
	if not (sh.get("alert", null) == null or sh["alert"] is String):
		return "corrupt"
	# Result
	var result = sh.get("result", null)
	if phase == "result" or phase == "ending":
		if not (result is Dictionary):
			return "corrupt"
		if not (result.get("outcome", null) in ["clear", "loss"]):
			return "corrupt"
		if not (result.get("deaths", null) is Array) or not (result.get("untreated", null) is Array) or not (result.get("messages", null) is Array):
			return "corrupt"
		for m in result["messages"]:
			if not (m is String):
				return "corrupt"
		if result["outcome"] == "clear":
			if not result["deaths"].is_empty() or not result["untreated"].is_empty():
				return "corrupt"
			for p in sh["patients"]:
				if p["status"] != "treated":
					return "corrupt"
			if phase == "ending" and int(sh["round"]) != 3:
				return "corrupt"
		else:
			if result["deaths"].is_empty() and result["untreated"].is_empty():
				return "corrupt"
	else:
		if result != null:
			return "corrupt"
	return "ok"


## Build a save envelope {schema, saved_at, state} (JSON safe).
static func build_envelope(state: Dictionary, saved_at: float = 0.0) -> Dictionary:
	return {"schema": SAVE_SCHEMA, "saved_at": saved_at, "state": encode_state(state)}


## Parse + validate a JSON string. Returns {ok, state, reason}.
static func parse_save_text(text: String) -> Dictionary:
	var parser := JSON.new()
	var err: int = parser.parse(text)
	if err != OK:
		return {"ok": false, "reason": "corrupt"}
	var env = parser.data
	if not (env is Dictionary):
		return {"ok": false, "reason": "corrupt"}
	if not _is_int(env.get("schema", null)):
		return {"ok": false, "reason": "corrupt"}
	if int(env["schema"]) != SAVE_SCHEMA:
		return {"ok": false, "reason": "version"}
	if not (env.get("state", null) is Dictionary):
		return {"ok": false, "reason": "corrupt"}
	var decoded: Dictionary = decode_state(env["state"])
	if not decoded["ok"]:
		return {"ok": false, "reason": decoded["reason"]}
	var why: String = validate_state(decoded["state"])
	if why != "ok":
		return {"ok": false, "reason": why}
	return {"ok": true, "state": decoded["state"]}


# ── File access ────────────────────────────────────────────────────────────
static func save_to_path(path: String, state: Dictionary) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(build_envelope(state, Time.get_unix_time_from_system())))
	f.close()
	return true


static func load_from_path(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {"ok": false, "reason": "missing"}
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return {"ok": false, "reason": "unavailable"}
	var text: String = f.get_as_text()
	f.close()
	if text.strip_edges() == "":
		return {"ok": false, "reason": "corrupt"}
	return parse_save_text(text)


# ── Settings (audio + accessibility) ───────────────────────────────────────
static func default_settings() -> Dictionary:
	return {"music": 0.6, "sfx": 0.8, "patients": 0.8, "muted": false, "reduced_motion": false}


static func sanitize_settings(raw) -> Dictionary:
	var out: Dictionary = default_settings()
	if not (raw is Dictionary):
		return out
	for key in ["music", "sfx", "patients"]:
		if raw.has(key) and _is_num(raw[key]):
			out[key] = clampf(float(raw[key]), 0.0, 1.0)
	for key in ["muted", "reduced_motion"]:
		if raw.has(key) and raw[key] is bool:
			out[key] = raw[key]
	return out


static func save_settings_to_path(path: String, settings: Dictionary) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(sanitize_settings(settings)))
	f.close()
	return true


static func load_settings_from_path(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return default_settings()
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return default_settings()
	var parser := JSON.new()
	if parser.parse(f.get_as_text()) != OK:
		f.close()
		return default_settings()
	f.close()
	return sanitize_settings(parser.data)
