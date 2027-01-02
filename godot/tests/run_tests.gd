extends SceneTree
## Ward 4 headless test suite.
## Run: godot --headless --path godot --script res://tests/run_tests.gd

var passed := 0
var failed := 0
var failures: Array = []


func _initialize() -> void:
	var t0 := Time.get_ticks_msec()
	test_layout_geometry()
	test_title_and_frozen_room()
	test_start_and_walk()
	test_treatment_rules()
	test_deadline_boundaries()
	test_death_rules()
	test_timeout_loss()
	test_shift_clear_and_flow()
	test_retry_and_ending()
	test_frame_rate_independence()
	test_randomisation()
	test_save_codec()
	test_patient_voices()
	print("")
	print("WARD 4 TESTS: %d passed, %d failed (%d ms)" % [passed, failed, Time.get_ticks_msec() - t0])
	for f in failures:
		print("  FAILED: " + f)
	quit(1 if failed > 0 else 0)


# ── assertion helpers ──────────────────────────────────────────────────────
func check(cond: bool, msg: String) -> void:
	if cond:
		passed += 1
	else:
		failed += 1
		failures.append(msg)
		print("FAIL: " + msg)


func near(a: float, b: float, eps: float, msg: String) -> void:
	check(absf(a - b) <= eps, "%s (got %s, want %s +/- %s)" % [msg, str(a), str(b), str(eps)])


# ── simulation helpers ─────────────────────────────────────────────────────
func active_state(run_seed: int = 424242, round_num: int = 1) -> Dictionary:
	var st: Dictionary = SimEngine.start_run(null, run_seed)
	if round_num > 1:
		# Walk through previous rounds with a perfect clear then continue.
		for r in range(1, round_num):
			clear_shift(st, 1.0 / 60.0)
			SimEngine.continue_from_result(st)
	SimEngine.begin_shift(st)
	return st


func bed_of(st: Dictionary, patient_id: String) -> String:
	for p in st["shift"]["patients"]:
		if p["id"] == patient_id:
			return p["bed"]
	return ""


func status_of(st: Dictionary, patient_id: String) -> String:
	for p in st["shift"]["patients"]:
		if p["id"] == patient_id:
			return p["status"]
	return ""


func patient_state(st: Dictionary, patient_id: String) -> Dictionary:
	for p in st["shift"]["patients"]:
		if p["id"] == patient_id:
			return p
	return {}


func critical_order(st: Dictionary) -> Array:
	# [bed of 10s patient, bed of 25s patient, other beds...]
	var beds10 := ""
	var beds25 := ""
	var others: Array = []
	for p in st["shift"]["patients"]:
		var def: Dictionary = CastData.get_patient(p["id"])
		if def["limit"] != null and int(def["limit"]) == 10:
			beds10 = p["bed"]
		elif def["limit"] != null and int(def["limit"]) == 25:
			beds25 = p["bed"]
		else:
			others.append(p["bed"])
	return [beds10, beds25] + others


## Play a route: each bed in `order` is selected as soon as the nurse is idle.
func play_route(st: Dictionary, order: Array, dt: float = 1.0 / 60.0, collect: Array = []) -> void:
	var idx := 0
	var guard := 0
	while st["phase"] == "active" and guard < 20000:
		guard += 1
		var sh: Dictionary = st["shift"]
		if sh["interaction"] == "idle":
			if idx < order.size():
				var ps: Dictionary = {}
				for p in sh["patients"]:
					if p["bed"] == order[idx]:
						ps = p
				if not ps.is_empty() and ps["status"] == "waiting":
					var ev: Array = SimEngine.select_bed(st, order[idx])
					collect.append_array(ev)
					idx += 1
				else:
					idx += 1
					continue
			else:
				# Nothing left to select: run out the clock.
				collect.append_array(SimEngine.advance(st, 0.25))
				continue
		collect.append_array(SimEngine.advance(st, dt))


func clear_shift(st: Dictionary, dt: float = 1.0 / 60.0, collect: Array = []) -> void:
	play_route(st, critical_order(st), dt, collect)


func event_types(events: Array) -> Array:
	var out := []
	for e in events:
		out.append(e["type"])
	return out


func count_events(events: Array, type: String) -> int:
	var n := 0
	for e in events:
		if e["type"] == type:
			n += 1
	return n


## Replays a single selection and returns the simulation elapsed time at each
## treat_start event (indexed by patient id).
func replay_route_times(run_seed: int, round_num: int, order: Array, dt: float = 1.0 / 60.0) -> Dictionary:
	var st: Dictionary = active_state(run_seed, round_num)
	var times := {}
	var idx := 0
	var guard := 0
	while st["phase"] == "active" and guard < 20000:
		guard += 1
		var sh: Dictionary = st["shift"]
		if sh["interaction"] == "idle":
			if idx < order.size():
				var ps: Dictionary = {}
				for p in sh["patients"]:
					if p["bed"] == order[idx]:
						ps = p
				if not ps.is_empty() and ps["status"] == "waiting":
					SimEngine.select_bed(st, order[idx])
					idx += 1
				else:
					idx += 1
					continue
			else:
				SimEngine.advance(st, 0.25)
				continue
		for e in SimEngine.advance(st, dt):
			if e["type"] == "treat_start":
				times[e["patient_id"]] = float(sh["elapsed"])
			if e["type"] == "treat_done":
				times[e["patient_id"] + "_done"] = float(sh["elapsed"])
	return {"times": times, "state": st}


# ── tests ──────────────────────────────────────────────────────────────────
func test_layout_geometry() -> void:
	check(CastData.BED_IDS.size() == 4, "exactly four beds exist")
	check(CastData.PATIENTS.size() == 12, "exactly twelve patients exist")
	for r in [1, 2, 3]:
		check(CastData.round_patients(r).size() == 4, "round %d has four patients" % r)
	# No corridor edge crosses a bed.
	for e in CastData.EDGES:
		var a: Vector2 = CastData.NAV[e[0]]
		var b: Vector2 = CastData.NAV[e[1]]
		for bed in CastData.BED_IDS:
			var rect: Rect2 = CastData.BED_RECTS[bed]
			check(not CastData.segment_intersects_rect(a, b, rect, 2.0), "corridor %s-%s stays clear of bed %s" % [e[0], e[1], bed])
	# Every path between stands exists and stays clear of beds.
	for from in CastData.BED_IDS:
		for to in CastData.BED_IDS:
			var pts: Array = CastData.find_path(from, to)
			check(pts.size() >= 1, "path %s -> %s exists" % [from, to])
			for i in range(1, pts.size()):
				for bed in CastData.BED_IDS:
					check(not CastData.segment_intersects_rect(pts[i - 1], pts[i], CastData.BED_RECTS[bed], 2.0), "path %s->%s clear of bed %s" % [from, to, bed])
	# Near-bed travel is about 1.2 s and the far first walk about 2-2.7 s.
	var d_near: float = CastData.polyline_length(CastData.find_path("H", "C")) / CastData.SPEED
	near(d_near, 1.25, 0.2, "home to nearest bed is about 1.2 s")
	var d_far: float = CastData.polyline_length(CastData.find_path("H", "A")) / CastData.SPEED
	near(d_far, 2.15, 0.35, "home to a far bed is about 2 s")
	# Cast integrity: every original patient keeps their name, age, form, limit.
	check(CastData.get_patient("paul")["form"] == "He says his chest feels tight." and CastData.get_patient("paul")["limit"] == 10, "Paul keeps form and deadline")
	check(CastData.get_patient("ivan")["limit"] == 25, "Ivan keeps the 25 s deadline")
	check(CastData.get_patient("sophie")["limit"] == null and CastData.get_patient("derek")["limit"] == null, "Sophie and Derek are non-critical")
	check(CastData.get_patient("ellen")["limit"] == 10 and CastData.get_patient("noah")["limit"] == 25, "Ellen 10s, Noah 25s")
	check(CastData.get_patient("grace")["limit"] == 10 and CastData.get_patient("leo")["limit"] == 25, "Grace 10s, Leo 25s")
	check(CastData.get_patient("claire")["form"] == "My chest. I can't breathe.", "Claire's form line is exact")


func test_title_and_frozen_room() -> void:
	var st: Dictionary = SimEngine.new_game()
	check(st["phase"] == "title", "new game starts on title")
	check(SimEngine.begin_shift(st) == false, "cannot begin a shift from title")
	var run: Dictionary = SimEngine.start_run(null, 1234)
	check(run["phase"] == "preshift", "new run starts pre-shift")
	check(run["shift"]["time_left"] == 59.0 and run["shift"]["elapsed"] == 0.0, "clock is 59 s before Start")
	# Room and clock are frozen: update and selection do nothing.
	var ev: Array = SimEngine.advance(run, 5.0)
	check(ev.is_empty() and run["shift"]["elapsed"] == 0.0 and run["shift"]["time_left"] == 59.0, "pre-shift simulation is frozen")
	check(SimEngine.select_bed(run, "A").is_empty(), "cannot select a patient before Start")
	check(SimEngine.begin_shift(run), "Start begins the shift")
	check(run["phase"] == "active" and run["shift"]["time_left"] == 59.0, "clock starts from 59 s")
	SimEngine.advance(run, 1.0)
	near(run["shift"]["elapsed"], 1.0, 1e-6, "clock runs after Start")
	near(run["shift"]["time_left"], 58.0, 1e-6, "time left counts down")
	check(SimEngine.format_clock(59.0) == "0:59" and SimEngine.format_clock(0.2) == "0:01" and SimEngine.format_clock(0.0) == "0:00", "clock formatting")


func test_start_and_walk() -> void:
	var st: Dictionary = active_state(424242)
	var target := "C"
	var ev: Array = SimEngine.select_bed(st, target)
	check(ev.size() == 1 and ev[0]["type"] == "select", "selecting a waiting patient starts a walk")
	check(st["shift"]["interaction"] == "walking" and st["shift"]["destination_bed"] == target, "interaction is walking")
	check(SimEngine.selected_patient(st)["bed"] == target, "selected patient is tracked")
	var sh: Dictionary = st["shift"]
	var dur: float = float(sh["travel"]["duration"])
	near(dur, 1.25, 0.2, "walk to nearest bed is about 1.25 s")
	# Another selection during the walk is ignored and not queued.
	check(SimEngine.select_bed(st, "A").is_empty(), "selecting during a walk is ignored")
	check(sh["destination_bed"] == target and sh["interaction"] == "walking", "destination does not change mid-walk")
	# Walk consumes shift time; treatment has not started.
	SimEngine.advance(st, dur * 0.5)
	check(sh["interaction"] == "walking" and status_of(st, patient_state_for_bed(st, target)) == "waiting", "no treatment before arrival")
	check(absf(float(sh["elapsed"]) - dur * 0.5) < 0.05, "walking consumes shift time")
	var evs: Array = SimEngine.advance(st, dur * 0.5 + 0.05)
	check(count_events(evs, "arrive") == 1 and count_events(evs, "treat_start") == 1, "arrival starts treatment")
	check(sh["interaction"] == "treating", "interaction is treating after arrival")
	check(float(sh["elapsed"]) >= dur - 1e-6 and float(sh["elapsed"]) <= dur + 0.06, "arrival happens at the travel duration")
	check(SimEngine.selected_patient(st).is_empty(), "selection ends when the nurse arrives")


func patient_state_for_bed(st: Dictionary, bed: String) -> String:
	for p in st["shift"]["patients"]:
		if p["bed"] == bed:
			return p["id"]
	return ""


func test_treatment_rules() -> void:
	var st: Dictionary = active_state(424242)
	var order := critical_order(st)
	var bed10: String = order[0]
	SimEngine.select_bed(st, bed10)
	var sh: Dictionary = st["shift"]
	var dur: float = float(sh["travel"]["duration"])
	var ev: Array = SimEngine.advance(st, dur + 0.01)
	check(count_events(ev, "treat_start") == 1, "treatment starts on arrival")
	var arrival_elapsed: float = dur
	# Cannot cancel or redirect during treatment.
	check(SimEngine.select_bed(st, order[1]).is_empty(), "selection ignored during treatment")
	check(sh["interaction"] == "treating" and sh["destination_bed"] == bed10, "cannot redirect treatment")
	ev = SimEngine.advance(st, 7.5)
	check(count_events(ev, "treat_done") == 0 and sh["interaction"] == "treating", "treatment still running at 7.5 s")
	var p: Dictionary = patient_state(st, patient_state_for_bed(st, bed10))
	near(float(p["treatment_elapsed"]), 7.51, 0.05, "treatment progress advances")
	ev = SimEngine.advance(st, 1.0)
	check(count_events(ev, "treat_done") == 1, "treatment completes after 8 s")
	check(sh["interaction"] == "idle" and sh["destination_bed"] == "", "nurse idle after treatment")
	near(float(sh["elapsed"]), arrival_elapsed + 8.0, 1e-3, "treatment consumes exactly 8 s")
	check(status_of(st, p["id"]) == "treated", "patient is treated")
	# No queued hidden order: the earlier ignored click does not auto-start.
	SimEngine.advance(st, 0.5)
	check(sh["interaction"] == "idle" and sh["destination_bed"] == "", "ignored click is not queued")


func _arrival_case(target_time: float, bed: String) -> Dictionary:
	# Builds an active shift where the nurse arrives at `target_time`.
	var st: Dictionary = active_state(424242)
	var dur: float = CastData.polyline_length(CastData.find_path("H", bed)) / CastData.SPEED
	var lead: float = maxf(0.0, target_time - dur)
	if lead > 0.0:
		SimEngine.advance(st, lead)
	SimEngine.select_bed(st, bed)
	var travel: Dictionary = st["shift"]["travel"]
	var now: float = float(st["shift"]["elapsed"])
	travel["elapsed"] = maxf(0.0, dur - (target_time - now))
	var guard := 0
	while st["phase"] == "active" and guard < 3000:
		guard += 1
		var ev: Array = SimEngine.advance(st, 0.02)
		if st["shift"]["interaction"] != "walking" or count_events(ev, "treat_start") == 1:
			break
	return {"state": st, "arrived": st["shift"]["interaction"] == "treating"}


func test_deadline_boundaries() -> void:
	var st0: Dictionary = active_state(424242)
	var order := critical_order(st0)
	var bed10: String = order[0]
	var bed25: String = order[1]
	var pid10 := patient_state_for_bed(st0, bed10)
	var pid25 := patient_state_for_bed(st0, bed25)

	# 10 s deadline: just before, at, just after.
	var c1 := _arrival_case(10.0 - 0.05, bed10)
	check(c1["arrived"] and status_of(c1["state"], pid10) == "treating", "10 s patient survives arrival at 9.95 s")
	var c2 := _arrival_case(10.0, bed10)
	check(c2["arrived"] and status_of(c2["state"], pid10) == "treating", "10 s patient survives arrival exactly at 10.0 s")
	var c3 := _arrival_case(10.05, bed10)
	check((not c3["arrived"]) and status_of(c3["state"], pid10) == "dead", "10 s patient dies when arrival is at 10.05 s")

	# 25 s deadline for the second critical patient.
	var c4 := _arrival_case(25.0 - 0.05, bed25)
	check(c4["arrived"] and status_of(c4["state"], pid25) == "treating", "25 s patient survives arrival at 24.95 s")
	var c5 := _arrival_case(25.0, bed25)
	check(c5["arrived"] and status_of(c5["state"], pid25) == "treating", "25 s patient survives arrival exactly at 25.0 s")
	var c6 := _arrival_case(25.05, bed25)
	check((not c6["arrived"]) and status_of(c6["state"], pid25) == "dead", "25 s patient dies when arrival is at 25.05 s")

	# Non-critical patients never die, even if ignored for the whole shift.
	var stn: Dictionary = active_state(424242)
	var evs: Array = []
	play_route(stn, [], 1.0 / 30.0, evs)
	check(stn["phase"] == "result" and stn["shift"]["result"]["outcome"] == "loss", "ignoring everyone loses the shift")
	check(stn["shift"]["result"]["deaths"].size() == 2, "exactly the two critical patients die")
	for p in stn["shift"]["patients"]:
		var def: Dictionary = CastData.get_patient(p["id"])
		if def["limit"] == null:
			check(p["status"] != "dead", "non-critical %s never dies during the shift" % def["name"])
			check(p["status"] == "waiting", "non-critical %s stays waiting at timeout" % def["name"])


func test_death_rules() -> void:
	var st: Dictionary = active_state(424242)
	var order := critical_order(st)
	var bed10: String = order[0]
	var pid10 := patient_state_for_bed(st, bed10)
	var def10: Dictionary = CastData.get_patient(pid10)
	# Wait past 10 s without selecting.
	var ev: Array = []
	for i in 6:
		ev.append_array(SimEngine.advance(st, 2.0))
	check(st["phase"] == "active", "a death does not end the shift")
	check(status_of(st, pid10) == "dead", "10 s patient dies at the deadline")
	check(count_events(ev, "death") == 1, "death event fires once")
	var death_ev: Dictionary = {}
	for e in ev:
		if e["type"] == "death":
			death_ev = e
	check(death_ev.get("text", "") == "Patient %s is dead." % def10["name"], "exact death alert copy")
	check(st["alert"] == "Patient %s is dead." % def10["name"], "state alert holds death text")
	# Dead bed is locked; other beds still selectable; death never fires twice.
	check(SimEngine.select_bed(st, bed10).is_empty(), "dead patient's bed is locked")
	var ev2: Array = SimEngine.advance(st, 3.0)
	check(count_events(ev2, "death") == 0 and status_of(st, pid10) == "dead", "dead patient cannot die twice")
	# The shift continues: treat another patient.
	var ev3: Array = SimEngine.select_bed(st, order[2])
	check(ev3.size() == 1 and st["shift"]["interaction"] == "walking", "other beds remain selectable after a death")
	ev3.append_array(SimEngine.advance(st, 12.0))
	check(status_of(st, patient_state_for_bed(st, order[2])) == "treated", "remaining patients can still be treated after a death")
	# Treat everyone left; the round is still a loss.
	play_route(st, order.slice(1), 1.0 / 30.0)
	check(st["phase"] == "result" and st["shift"]["result"]["outcome"] == "loss", "a shift with a death cannot clear")
	check("Patient %s is dead." % def10["name"] in st["shift"]["result"]["messages"], "result repeats the death copy")
	check(SimEngine.continue_from_result(st) == false, "cannot continue from a lost shift")


func test_timeout_loss() -> void:
	var st: Dictionary = active_state(424242)
	var order := critical_order(st)
	# Treat only the two critical patients, then let the clock run out.
	var ev: Array = []
	play_route(st, [order[0], order[1]], 1.0 / 30.0, ev)
	check(st["phase"] == "result", "shift ends when the clock reaches zero")
	check(float(st["shift"]["elapsed"]) == 59.0 and float(st["shift"]["time_left"]) == 0.0, "clock ends at 0:00")
	var res: Dictionary = st["shift"]["result"]
	check(res["outcome"] == "loss", "timeout with untreated patients is a loss")
	check(res["deaths"].is_empty(), "nobody died in this timeout case")
	check(res["untreated"].size() == 2, "two untreated patients reported")
	var names := []
	for p in st["shift"]["patients"]:
		var def: Dictionary = CastData.get_patient(p["id"])
		if p["status"] == "waiting":
			names.append(def["name"])
			check("Shift over. %s was not treated." % def["name"] in res["messages"], "exact timeout copy for %s" % def["name"])
	check(st["alert"] == "Shift over. %s was not treated." % names[0] or st["alert"] == "Shift over. %s was not treated." % names[1], "state alert holds timeout copy")
	# Untreated patients do not die at timeout.
	for p in st["shift"]["patients"]:
		if p["status"] != "treated" and p["status"] != "dead":
			check(p["status"] == "waiting", "untreated patient is not marked dead at timeout")


func test_shift_clear_and_flow() -> void:
	var st: Dictionary = active_state(424242)
	var order := critical_order(st)
	var ev: Array = []
	clear_shift(st, 1.0 / 60.0, ev)
	check(st["phase"] == "result" and st["shift"]["result"]["outcome"] == "clear", "intended order clears shift 1")
	check(count_events(ev, "treat_done") == 4, "four treatments complete")
	check(count_events(ev, "shift_clear") == 1, "shift_clear event fires once")
	check(count_events(ev, "death") == 0, "nobody dies on the clear route")
	for p in st["shift"]["patients"]:
		check(p["status"] == "treated", "all four patients treated")
	check(float(st["shift"]["elapsed"]) < 59.0, "shift stops as soon as the fourth treatment finishes")
	near(float(st["shift"]["elapsed"]), float(st["shift"]["time_left"]) * -1.0 + 59.0, 1e-6, "time_left matches elapsed")
	check(float(st["shift"]["time_left"]) >= 3.0, "a perfect run leaves a few seconds or more")
	# No further simulation after the result.
	var elapsed_before: float = float(st["shift"]["elapsed"])
	check(SimEngine.advance(st, 2.0).is_empty() and float(st["shift"]["elapsed"]) == elapsed_before, "simulation stops at result")
	check(SimEngine.select_bed(st, "A").is_empty(), "no selection after result")
	# Continue is required; the next shift starts frozen.
	check(st["cleared_rounds"] == 1, "cleared rounds updated")
	check(SimEngine.continue_from_result(st), "Continue advances to shift 2")
	check(st["phase"] == "preshift" and int(st["round"]) == 2 and int(st["shift"]["round"]) == 2, "shift 2 pre-shift screen")
	check(st["cleared_rounds"] == 1, "cleared rounds persist across continue")
	check(st["shift"]["time_left"] == 59.0 and st["shift"]["patients"][0]["status"] == "waiting", "new shift is fresh and frozen")
	check(SimEngine.select_bed(st, "A").is_empty(), "frozen until Start is pressed again")


func test_retry_and_ending() -> void:
	var st: Dictionary = active_state(98765)
	var seed_before: int = int(st["seed"])
	var assign_before = st["assignments"].duplicate(true)
	clear_shift(st)
	SimEngine.continue_from_result(st)
	# Lose shift 2 by doing nothing, then retry.
	SimEngine.begin_shift(st)
	play_route(st, [], 1.0 / 30.0)
	check(st["phase"] == "result" and st["shift"]["result"]["outcome"] == "loss", "shift 2 lost when ignored")
	var retried: Dictionary = SimEngine.retry_run(st)
	check(retried["phase"] == "preshift" and int(retried["round"]) == 1 and int(retried["cleared_rounds"]) == 0, "Retry resets the run to shift 1")
	check(retried["shift"]["patients"][0]["status"] == "waiting" and retried["shift"]["result"] == null, "Retry clears treatment progress")
	check(int(retried["seed"]) == seed_before, "Retry keeps the recorded seed")
	check(retried["assignments"] == assign_before, "Retry reproduces the same patient/bed assignment")
	# Clear all three shifts in one run without Retry.
	var run: Dictionary = SimEngine.start_run(null, 24680)
	for r in [1, 2, 3]:
		check(run["phase"] == "preshift" and int(run["round"]) == r, "shift %d pre-shift" % r)
		SimEngine.begin_shift(run)
		clear_shift(run)
		check(run["phase"] == "result" and run["shift"]["result"]["outcome"] == "clear", "shift %d cleared" % r)
		check(SimEngine.continue_from_result(run), "Continue after shift %d" % r)
	check(run["phase"] == "ending" and int(run["cleared_rounds"]) == 3, "clearing all three shifts reaches the ending")
	check(int(run["seed"]) == 24680, "run seed is recorded")
	# A new run after the ending picks a fresh seed and fresh assignments.
	var again: Dictionary = SimEngine.start_run(run)
	check(again["phase"] == "preshift" and int(again["round"]) == 1 and int(again["cleared_rounds"]) == 0, "Play again starts a new run")
	check(again["assignments"] != assign_before or int(again["seed"]) != seed_before, "new run reseeds the ward")
	# No patient repeats within a run.
	for r in [1, 2, 3]:
		var seen := {}
		for entry in run["assignments"][r - 1]:
			check(not seen.has(entry["patient_id"]), "no patient repeats in shift %d" % r)
			seen[entry["patient_id"]] = true
			check(int(CastData.get_patient(entry["patient_id"])["round"]) == r, "shift %d receives its own cast" % r)


func test_frame_rate_independence() -> void:
	var clear_time := -1.0
	for dt in [1.0 / 144.0, 1.0 / 60.0, 1.0 / 30.0, 0.1, 0.25]:
		var st: Dictionary = active_state(424242)
		clear_shift(st, dt)
		check(st["phase"] == "result" and st["shift"]["result"]["outcome"] == "clear", "clear at dt=%s" % str(dt))
		var t: float = float(st["shift"]["elapsed"])
		if clear_time < 0.0:
			clear_time = t
		else:
			near(t, clear_time, 1e-6, "clear time identical at dt=%s" % str(dt))
	# Deadlines are identical across frame rates too (wrong first choice).
	for dt in [1.0 / 144.0, 1.0 / 60.0, 0.1]:
		var st2: Dictionary = active_state(424242)
		var order := critical_order(st2)
		play_route(st2, [order[2], order[0], order[1]], dt)
		check(status_of(st2, patient_state_for_bed(st2, order[0])) == "dead", "wrong first choice kills the 10 s patient at dt=%s" % str(dt))
		check(st2["shift"]["result"]["outcome"] == "loss", "wrong first choice loses at dt=%s" % str(dt))


func test_randomisation() -> void:
	var layouts := {}
	var distinct := 0
	var seeds_to_try := 48
	for k in seeds_to_try:
		var seed_v: int = 1000 + k * 7919
		var a: Array = CastData.make_assignments(seed_v)
		var b: Array = CastData.make_assignments(seed_v)
		check(a == b, "seed %d reproduces the same assignment" % seed_v)
		var key: String = JSON.stringify(a)
		if not layouts.has(key):
			layouts[key] = true
			distinct += 1
		for r in [1, 2, 3]:
			var shift_a: Array = a[r - 1]
			var beds := {}
			var ids := {}
			for entry in shift_a:
				beds[entry["bed"]] = true
				ids[entry["patient_id"]] = true
			check(beds.size() == 4 and ids.size() == 4, "seed %d shift %d has 4 unique beds and patients" % [seed_v, r])
			check(ids.size() == 4 and beds.has("A") and beds.has("B") and beds.has("C") and beds.has("D"), "seed %d shift %d uses beds A-D" % [seed_v, r])
		# Every seeded run must be solvable and every wrong first choice must
		# lose the 10-second patient.
		var st: Dictionary = SimEngine.start_run(null, seed_v)
		for r in [1, 2, 3]:
			# Solve this shift from a fresh copy of its pre-shift state.
			var pre: Dictionary = st.duplicate(true)
			var order := critical_order(pre)
			# Solve with the critical-first order.
			SimEngine.begin_shift(st)
			var times := _play_and_capture(st, order)
			check(st["phase"] == "result" and st["shift"]["result"]["outcome"] == "clear", "seed %d shift %d is solvable" % [seed_v, r])
			var pid10 := patient_state_for_bed(pre, order[0])
			var pid25 := patient_state_for_bed(pre, order[1])
			check(times.has(pid10) and float(times[pid10]) <= 10.0 + 1e-6, "seed %d shift %d 10 s patient started in time (%.3f)" % [seed_v, r, float(times.get(pid10, 99.0))])
			check(times.has(pid25) and float(times[pid25]) <= 25.0 + 1e-6, "seed %d shift %d 25 s patient started in time (%.3f)" % [seed_v, r, float(times.get(pid25, 99.0))])
			check(float(st["shift"]["time_left"]) >= 3.0, "seed %d shift %d perfect run leaves spare time" % [seed_v, r])
			if int(st["round"]) < 3:
				SimEngine.continue_from_result(st)
				check(st["shift"]["round"] == r + 1, "seed %d continues to next shift" % seed_v)
			# Each wrong first choice must be able to lose the 10 s patient.
			for w in [1, 2, 3]:
				var wrong: Dictionary = pre.duplicate(true)
				SimEngine.begin_shift(wrong)
				var w_order: Array = [order[w], order[0], order[1], order[2], order[3]]
				_play_and_capture(wrong, w_order)
				var died: bool = status_of(wrong, pid10) == "dead"
				check(died and wrong["shift"]["result"]["outcome"] == "loss", "seed %d shift %d wrong first choice (%s) loses the 10 s patient" % [seed_v, r, order[w]])
	check(distinct >= 20, "seeds produce varied assignments (%d distinct)" % distinct)
	# Original fixed layout is not hardcoded: at least one seed moves Paul off bed A.
	var moved := false
	for k in 48:
		var a2: Array = CastData.make_assignments(500 + k * 104729)
		for entry in a2[0]:
			if entry["patient_id"] == "paul" and entry["bed"] != "A":
				moved = true
	check(moved, "patient bed positions are shuffled between runs")


func _play_and_capture(st: Dictionary, order: Array) -> Dictionary:
	var times := {}
	var idx := 0
	var guard := 0
	while st["phase"] == "active" and guard < 20000:
		guard += 1
		var sh: Dictionary = st["shift"]
		if sh["interaction"] == "idle":
			if idx < order.size():
				var ps: Dictionary = {}
				for p in sh["patients"]:
					if p["bed"] == order[idx]:
						ps = p
				if not ps.is_empty() and ps["status"] == "waiting":
					SimEngine.select_bed(st, order[idx])
					idx += 1
				else:
					idx += 1
					continue
			else:
				SimEngine.advance(st, 0.25)
				continue
		for e in SimEngine.advance(st, 0.02):
			if e["type"] == "treat_start":
				times[e["patient_id"]] = float(sh["elapsed"])
	return times


func test_save_codec() -> void:
	# Mid-walk snapshot round trip + deterministic continuation.
	var st: Dictionary = active_state(555111)
	var order := critical_order(st)
	SimEngine.select_bed(st, order[0])
	SimEngine.advance(st, 0.7)
	var paused_copy: Dictionary = st.duplicate(true)
	SimEngine.set_paused(paused_copy, true)
	var text: String = JSON.stringify(SaveCodec.build_envelope(paused_copy, 123.0))
	var parsed: Dictionary = SaveCodec.parse_save_text(text)
	check(parsed["ok"], "mid-walk save parses and validates (%s)" % str(parsed.get("reason", "")))
	if parsed["ok"]:
		var r: Dictionary = parsed["state"]
		check(r["paused"] == true, "paused flag survives the round trip")
		check(r["shift"]["interaction"] == "walking" and r["shift"]["destination_bed"] == order[0], "walk destination survives restore")
		near(float(r["shift"]["elapsed"]), float(paused_copy["shift"]["elapsed"]), 1e-6, "elapsed time survives restore")
		near(float(r["shift"]["travel"]["elapsed"]), float(paused_copy["shift"]["travel"]["elapsed"]), 1e-6, "travel progress survives restore")
		check(r["shift"]["travel"]["points"] is Array and r["shift"]["travel"]["points"][0] is Vector2, "travel points decode to vectors")
		check(r["seed"] == paused_copy["seed"] and r["assignments"] == paused_copy["assignments"], "seed and assignments survive restore")
		# Restored state must not create a second destination or duplicate treatment.
		check(SimEngine.select_bed(r, order[1]).is_empty(), "restored walk ignores new selections")
		SimEngine.set_paused(r, false)
		var res_orig: Dictionary = paused_copy.duplicate(true)
		SimEngine.set_paused(res_orig, false)
		var t := 0.0
		while t < 15.0 and r["phase"] == "active":
			t += 0.05
			SimEngine.advance(r, 0.05)
			SimEngine.advance(res_orig, 0.05)
		check(float(r["shift"]["elapsed"]) == float(res_orig["shift"]["elapsed"]), "restored simulation continues identically")
		check(status_of(r, order[0]) == status_of(res_orig, order[0]), "restored treatment state continues identically")
	# Result state round trip.
	var cleared: Dictionary = active_state(555111)
	_play_and_capture(cleared, critical_order(cleared))
	var cleared_rt: Dictionary = SaveCodec.parse_save_text(JSON.stringify(SaveCodec.build_envelope(cleared, 1.0)))
	check(cleared_rt["ok"] and cleared_rt["state"]["phase"] == "result", "result snapshot round trips")
	if cleared_rt["ok"]:
		check(SimEngine.continue_from_result(cleared_rt["state"]), "restored result can continue")
		check(cleared_rt["state"]["phase"] == "preshift" and int(cleared_rt["state"]["round"]) == 2, "restored result continues to shift 2")
	# Rejections.
	check(SaveCodec.parse_save_text("{not json")["reason"] == "corrupt", "corrupt JSON rejected")
	check(SaveCodec.parse_save_text("")["reason"] == "corrupt", "empty save rejected")
	check(SaveCodec.parse_save_text("[]")["reason"] == "corrupt", "non-object save rejected")
	check(SaveCodec.parse_save_text(JSON.stringify({"schema": 99, "state": {}}))["reason"] == "version", "future schema rejected as version")
	var env: Dictionary = SaveCodec.build_envelope(paused_copy, 1.0)
	env["state"]["schema"] = 2
	check(SaveCodec.parse_save_text(JSON.stringify(env))["reason"] == "version", "state schema version rejected")
	# Tampering: patient does not match assignment for that bed.
	var bad1: Dictionary = SaveCodec.build_envelope(paused_copy, 1.0)
	bad1["state"]["shift"]["patients"][0]["id"] = "sophie"
	check(SaveCodec.parse_save_text(JSON.stringify(bad1))["reason"] == "corrupt", "patient/bed mismatch rejected")
	# Tampering: time_left inconsistent with elapsed.
	var bad2: Dictionary = SaveCodec.build_envelope(paused_copy, 1.0)
	bad2["state"]["shift"]["time_left"] = 50.0
	check(SaveCodec.parse_save_text(JSON.stringify(bad2))["reason"] == "corrupt", "inconsistent clock rejected")
	# Tampering: walking but no travel.
	var bad3: Dictionary = SaveCodec.build_envelope(paused_copy, 1.0)
	bad3["state"]["shift"]["travel"] = null
	check(SaveCodec.parse_save_text(JSON.stringify(bad3))["reason"] == "corrupt", "walking without travel rejected")
	# Tampering: clear with a dead patient.
	var bad4: Dictionary = SaveCodec.build_envelope(cleared, 1.0)
	bad4["state"]["shift"]["patients"][0]["status"] = "dead"
	check(SaveCodec.parse_save_text(JSON.stringify(bad4))["reason"] == "corrupt", "clear with death rejected")
	# Tampering: bad bed id.
	var bad5: Dictionary = SaveCodec.build_envelope(paused_copy, 1.0)
	bad5["state"]["shift"]["destination_bed"] = "Z"
	check(SaveCodec.parse_save_text(JSON.stringify(bad5))["reason"] == "corrupt", "invalid bed rejected")
	# Missing / file helpers.
	var missing: Dictionary = SaveCodec.load_from_path("user://ward4_test_missing.json")
	check(not missing["ok"] and missing["reason"] == "missing", "missing save reported as missing")
	var tmp_path := "user://ward4_test_roundtrip.json"
	check(SaveCodec.save_to_path(tmp_path, paused_copy), "save writes to disk")
	var loaded: Dictionary = SaveCodec.load_from_path(tmp_path)
	check(loaded["ok"], "save loads from disk (%s)" % str(loaded.get("reason", "")))
	if loaded["ok"]:
		near(float(loaded["state"]["shift"]["elapsed"]), float(paused_copy["shift"]["elapsed"]), 1e-9, "disk save preserves elapsed time")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(tmp_path))
	# Pre-shift and ending states validate.
	var pre: Dictionary = SimEngine.start_run(null, 31)
	check(SaveCodec.parse_save_text(JSON.stringify(SaveCodec.build_envelope(pre, 1.0)))["ok"], "pre-shift snapshot validates")
	var end_state: Dictionary = SimEngine.start_run(null, 31)
	for r in [1, 2, 3]:
		SimEngine.begin_shift(end_state)
		_play_and_capture(end_state, critical_order(end_state))
		SimEngine.continue_from_result(end_state)
	check(end_state["phase"] == "ending", "ending reached")
	check(SaveCodec.parse_save_text(JSON.stringify(SaveCodec.build_envelope(end_state, 1.0)))["ok"], "ending snapshot validates")
	# Settings sanitisation / clamping.
	var s: Dictionary = SaveCodec.sanitize_settings({"music": 2.0, "sfx": -1.0, "patients": 3.0, "muted": true, "reduced_motion": "yes", "junk": 3})
	check(s["music"] == 1.0 and s["sfx"] == 0.0 and s["patients"] == 1.0 and s["muted"] == true and s["reduced_motion"] == false, "settings are clamped and sanitised")
	check(SaveCodec.default_settings().has("patients") and float(SaveCodec.default_settings()["patients"]) == 0.8, "patient voice volume has a default")
	var old_settings: Dictionary = SaveCodec.sanitize_settings({"music": 0.4, "sfx": 0.5, "muted": false, "reduced_motion": false})
	check(old_settings["music"] == 0.4 and old_settings["sfx"] == 0.5 and float(old_settings["patients"]) == 0.8, "older settings keep music and effects and gain patient volume")
	var s2: Dictionary = SaveCodec.load_settings_from_path("user://ward4_no_settings.json")
	check(s2 == SaveCodec.default_settings(), "missing settings fall back to defaults")


# ── Patient voices, characters and audio profiles ───────────────────────────
func test_patient_voices() -> void:
	# 1. Every patient has a profile with a real, distinct sound identity.
	var ids: Array = CastData.PATIENTS.map(func(p): return p["id"])
	check(ids.size() == 12, "twelve patients in the cast")
	var signatures := {}
	var clip_sets := {}
	for pid in ids:
		check(PatientVoiceData.has_profile(pid), "voice profile exists for %s" % pid)
		var prof: Dictionary = PatientVoiceData.get_profile(pid)
		if prof.is_empty():
			continue
		var pool: Array = prof["idle"]
		check(pool.size() >= 2, "%s has a varied idle pool" % pid)
		var sig := "%s|%s|%s|%s" % [str(prof["interval"]), str(prof["pitch"]), str(prof["db"]), str(pool.map(func(e): return e[0]))]
		signatures[sig] = true
		var names: Array = pool.map(func(e): return e[0])
		names.sort()
		# Two patients must not share the exact same idle pool and timing.
		var pool_key := str(names)
		check(not clip_sets.has(pool_key), "%s does not repeat another patient's exact sound pool" % pid)
		clip_sets[pool_key] = pid
		for entry in prof["idle"] + prof["calm"]:
			check(FileAccess.file_exists(PatientVoiceData.PATIENT_DIR + str(entry[0]) + ".ogg"), "clip %s exists for %s" % [str(entry[0]), pid])
		check(FileAccess.file_exists(PatientVoiceData.PATIENT_DIR + str(prof["react"][0]) + ".ogg"), "reaction clip exists for %s" % pid)
		check(float(prof["interval"][1]) > float(prof["interval"][0]), "%s idle interval has a random range" % pid)
		check(float(prof["pitch"][1]) > float(prof["pitch"][0]), "%s has pitch variation" % pid)
	check(signatures.size() == 12, "every patient has a unique voice signature (%d/12)" % signatures.size())
	check(FileAccess.file_exists(PatientVoiceData.EVENT_DIR + "final_breath.ogg"), "final breath event cue exists")
	check(FileAccess.file_exists(PatientVoiceData.EVENT_DIR + "treat_success.ogg"), "treatment success event cue exists")
	for clip in PatientVoiceData.all_clip_names():
		check(FileAccess.file_exists(PatientVoiceData.PATIENT_DIR + str(clip) + ".ogg"), "voice library clip %s exists" % str(clip))
	# Pan: left beds sit left of centre, right beds right of centre.
	check(PatientVoiceData.pan_for_bed("A") < -0.1 and PatientVoiceData.pan_for_bed("B") < -0.1, "left beds pan left")
	check(PatientVoiceData.pan_for_bed("C") > 0.05 and PatientVoiceData.pan_for_bed("D") > 0.05, "right beds pan right")

	# 2. Headless state machine (no audio output needed).
	PatientVoice.active_idles = 0
	var v := PatientVoice.new()
	get_root().add_child(v)
	v.stream_provider = func(_name: String, _is_event: bool) -> AudioStream: return null
	v.setup("A", "paul", 77)
	check(v.state == "idle" and not v.locked and not v.active, "new voice is idle and not locked")
	v.start_waiting(0.0)
	check(v.active and v.state == "idle", "voice starts waiting")
	v._process(100.0)
	var paul_clips: Array = PatientVoiceData.get_profile("paul")["idle"].map(func(e): return e[0])
	check(paul_clips.has(v.last_clip), "waiting patient picks a clip from their own pool (%s)" % v.last_clip)
	check(v.stats["idle_scheduled"] == 1, "idle sound is scheduled after the waiting delay")
	# Determinism: same seed -> same first clip; another patient differs in pool.
	var v_same := PatientVoice.new()
	get_root().add_child(v_same)
	v_same.stream_provider = v.stream_provider
	v_same.setup("A", "paul", 77)
	v_same.start_waiting(0.0)
	v_same._process(100.0)
	check(v_same.last_clip == v.last_clip, "voice randomisation is deterministic for a run seed")
	# Selection reaction.
	var before_react: int = int(v.stats["react_played"])
	check(v.on_select(), "selection plays a reaction")
	check(int(v.stats["react_played"]) == before_react + 1, "reaction counted")
	check(v.last_clip == str(PatientVoiceData.get_profile("paul")["react"][0]), "reaction uses the patient's own clip")
	# Treatment: distress stops, calm pool takes over.
	v.start_treating()
	check(v.state == "calm", "treatment switches the voice to calm")
	v._process(100.0)
	var calm_clips: Array = PatientVoiceData.get_profile("paul")["calm"].map(func(e): return e[0])
	check(calm_clips.has(v.last_clip), "during/after treatment only calm sounds play (%s)" % v.last_clip)
	check(v.stats["idle_stopped"] == 0, "nothing was playing to stop in the fake-stream test")
	# Treatment success cue.
	v.on_treat_done()
	check(int(v.stats["done_played"]) == 1 and v.last_clip == "treat_success", "treatment success plays the positive cue")
	check(v.state == "calm", "treated patient stays calm")
	# Death: one final breath, lock, silence forever.
	var first_death: bool = v.on_death()
	check(first_death, "first death handling plays the final breath")
	check(int(v.stats["death_cue_played"]) == 1 and v.last_clip == "final_breath", "final breath cue played once")
	check(v.locked and v.state == "dead" and not v.active, "dead voice is locked")
	var second_death: bool = v.on_death()
	check(not second_death, "a repeated death event is ignored")
	check(int(v.stats["death_cue_played"]) == 1, "final breath never repeats")
	var scheduled_before: int = int(v.stats["idle_scheduled"])
	v._process(100.0)
	check(int(v.stats["idle_scheduled"]) == scheduled_before, "dead patient never schedules idle sounds again")
	check(not v.on_select(), "dead patient does not react to selection")
	v.on_treat_done()
	check(int(v.stats["done_played"]) == 1, "dead patient does not play a treatment cue")
	# Restore: a dead patient from a save is locked without replaying the cue.
	v.setup("A", "paul", 77)
	v.restore_dead()
	check(v.locked and int(v.stats["death_cue_played"]) == 0, "restored dead patient is locked and silent")
	# Restore: treated patient is calm, no cue.
	v.setup("A", "paul", 77)
	v.restore_treated()
	check(v.state == "calm" and v.active and int(v.stats["done_played"]) == 0, "restored treated patient is calm without a cue")
	# Pause stops scheduling.
	var sched0: int = int(v.stats["idle_scheduled"])
	v.set_paused(true)
	v._process(100.0)
	check(int(v.stats["idle_scheduled"]) == sched0, "paused voice does not schedule sounds")
	v.set_paused(false)
	v._process(100.0)
	check(int(v.stats["idle_scheduled"]) == sched0 + 1, "unpaused voice resumes")
	# Idle sounds never stack on one patient channel.
	v._idle_playing = true
	var sched1: int = int(v.stats["idle_scheduled"])
	v._process(100.0)
	check(int(v.stats["idle_scheduled"]) == sched1, "one patient channel never stacks idle clips")
	v._idle_playing = false
	v.queue_free()
	v_same.queue_free()

	# 3. Global overlap limit: at most two patients vocalise at once, events bypass it.
	PatientVoice.active_idles = 0
	var real_stream: AudioStream = load(PatientVoiceData.PATIENT_DIR + "breath_calm_c.ogg")
	var real_provider := func(_name: String, _is_event: bool) -> AudioStream: return real_stream
	var voices: Array = []
	for pair in [["A", "paul"], ["B", "sophie"], ["C", "derek"]]:
		var pv := PatientVoice.new()
		get_root().add_child(pv)
		pv.stream_provider = real_provider
		pv.setup(pair[0], pair[1], 5)
		pv.start_waiting(0.0)
		voices.append(pv)
	for pv in voices:
		pv._process(50.0)
	check(PatientVoice.active_idles == 2, "at most two idle voices sound at once (%d)" % PatientVoice.active_idles)
	check(int(voices[2].stats["idle_skipped_overlap"]) == 1, "overlapping idle voice is skipped")
	# The priority event (select reaction) still plays.
	check(voices[2].on_select(), "priority reaction plays even when idle voices are full")
	voices[0]._release_idle_slot()
	check(PatientVoice.active_idles == 1, "finished idle voice frees its slot")
	voices[2]._process(5.0)
	check(int(voices[2].stats["idle_played"]) == 1, "skipped voice plays once a slot is free")
	for pv in voices:
		pv.queue_free()
	PatientVoice.active_idles = 0

	# 4. One patient's death leaves the others untouched.
	var wv := WardVoices.new()
	get_root().add_child(wv)
	for child in wv.get_children():
		child.stream_provider = func(_name: String, _is_event: bool) -> AudioStream: return null
	var st: Dictionary = SimEngine.start_run(null, 424242)
	wv.bind(st["shift"]["patients"])
	var dead_bed := bed_of(st, "paul")
	var voices_before := {}
	for bed in ["A", "B", "C", "D"]:
		voices_before[bed] = wv.voice_for(bed).patient_id
		check(wv.voice_for(bed).active, "bound voice %s is active" % bed)
	wv.on_death(dead_bed)
	check(wv.voice_for(dead_bed).locked and wv.voice_for(dead_bed).state == "dead", "dead bed voice is locked")
	for bed in ["A", "B", "C", "D"]:
		if bed == dead_bed:
			continue
		var other: PatientVoice = wv.voice_for(bed)
		check(not other.locked and other.active, "other bed %s keeps its voice after a death" % bed)
		var before: int = int(other.stats["idle_scheduled"])
		other._process(100.0)
		check(int(other.stats["idle_scheduled"]) == before + 1, "other bed %s still vocalises after a death" % bed)
	# Patient identity stays with the bed mapping.
	wv.bind(st["shift"]["patients"])
	check(wv.voice_for(dead_bed).patient_id == voices_before[dead_bed], "voice binding is stable")
	# Shift loss quiets waiting voices, treated stay calm.
	var st2: Dictionary = SimEngine.start_run(null, 424242)
	SimEngine.begin_shift(st2)
	wv.bind(st2["shift"]["patients"])
	wv.on_result("loss")
	for bed in ["A", "B", "C", "D"]:
		check(wv.voice_for(bed).state == "idle" and not wv.voice_for(bed).active, "untreated voice %s is quiet after a shift loss" % bed)
	wv.queue_free()
	PatientVoice.active_idles = 0

	# 5. Characters: twelve distinct RGS-built heads with expression sets.
	var head_hashes := {}
	for pid in ids:
		var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/art/patient_rig.json")).get(pid, {})
		check(str(meta.get("headEngine", "")) == "rgs", "%s uses the RGS character head" % pid)
		for suffix in ["head", "face_blink", "face_react", "face_treat", "face_relief", "face_dead"]:
			var path := "res://assets/art/patient_%s_%s.png" % [pid, suffix]
			check(FileAccess.file_exists(path), "character image %s exists" % path)
			check(ResourceLoader.exists(path), "character image %s is imported" % path)
		var head_bytes: PackedByteArray = FileAccess.get_file_as_bytes("res://assets/art/patient_%s_head.png" % pid)
		head_hashes[head_bytes.get_string_from_ascii()] = true if head_bytes.size() == 0 else head_hashes.get(head_bytes.get_string_from_ascii(), 0)
		head_hashes[pid] = head_bytes.size()
	var sizes := {}
	for pid in ids:
		sizes[int(head_hashes[pid])] = true
	check(sizes.size() >= 8, "patient head images differ in content (%d distinct sizes)" % sizes.size())
	# Rig metadata keeps every patient's own motion data.
	var rig_meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/art/patient_rig.json"))
	check(rig_meta.size() == 12, "rig metadata covers twelve patients")

	# 6. Animation timing: rigs exist and nobody shares the same rhythm.
	var rigs: Array = []
	for pid in ids:
		var rig := PatientRig.new()
		get_root().add_child(rig)
		rig.setup(pid)
		rigs.append([pid, rig])
		for anim_name in ["idle", "react", "treat", "thumbs_up", "relief_idle", "dead"]:
			check(rig.anim.has_animation(anim_name), "%s rig has animation %s" % [pid, anim_name])
		var idle_anim: Animation = rig.anim.get_animation("idle")
		check(idle_anim != null and idle_anim.loop_mode == Animation.LOOP_LINEAR, "%s idle animates in a loop" % pid)
		check(rig.timing["blink_times"].size() >= 1, "%s blinks in idle" % pid)
		check(rig.timing["react_times"].size() >= 1, "%s changes expression in idle" % pid)
	var rhythms := {}
	for pair in rigs:
		var key := "%.3f|%.2f|%.2f|%d|%d" % [float(pair[1].timing["length"]), float(pair[1].timing["bounce_amp"]), float(pair[1].timing["breath_amp"]), int(pair[1].timing["bounce_cycles"]), int(pair[1].timing["breath_cycles"])]
		rhythms[key] = true
	check(rhythms.size() == 12, "all twelve patients have individual motion timing (%d/12)" % rhythms.size())
	for pair in rigs:
		pair[1].queue_free()
