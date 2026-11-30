import XCTest
@testable import RunwayCore

final class ScheduleTests: XCTestCase {
    func dentist(_ anchor: Date) -> PlanTask {
        RulesPlanner.makeTask(.init(title: "Dentist", rawText: "Dentist", anchor: anchor, travelMinutes: 45),
                              prefs: Prefs(), now: T.now, calendar: T.cal)
    }

    func testUpNextIsTheStepInProgress() throws {
        let task = dentist(T.date(9, 10, 8, 0))
        let shower = try XCTUnwrap(task.steps.first { $0.title == "Shower" })
        let now = shower.startAt!.addingTimeInterval(5 * 60)
        let item = try XCTUnwrap(Schedule.upNext(in: [task], now: now))
        XCTAssertEqual(item.step.title, "Shower")
        XCTAssertEqual(item.state, .inProgress)
        XCTAssertEqual(item.next?.title, "Get dressed")
    }

    func testUpNextSkipsStepsThatAlreadyEnded() throws {
        let task = dentist(T.date(9, 10, 8, 0))
        let leave = task.keyTimes.leave!
        let item = try XCTUnwrap(Schedule.upNext(in: [task], now: leave.addingTimeInterval(-60)))
        XCTAssertEqual(item.step.kind, .transition)
        let late = try XCTUnwrap(Schedule.upNext(in: [task], now: leave.addingTimeInterval(56 * 60)))
        XCTAssertEqual(late.step.kind, .travel)
        XCTAssertEqual(late.state, .late)
    }

    func testGroups() {
        let today = dentist(T.date(9, 7, 18, 0))
        let later = dentist(T.date(9, 12, 8, 0))
        let project = RulesPlanner.makeTask(.init(title: "Oil change", rawText: "Oil change"), prefs: Prefs(), now: T.now, calendar: T.cal)
        var done = dentist(T.date(9, 9, 8, 0))
        done.isDone = true
        let groups = Schedule.groups([later, project, today, done], now: T.now, calendar: T.cal)
        XCTAssertEqual(groups.map(\.kind), [.today, .upcoming, .someday, .done])
    }

    func testOverlapsAreFound() {
        let a = dentist(T.date(9, 10, 8, 0))
        let b = dentist(T.date(9, 10, 8, 30))
        let c = dentist(T.date(9, 10, 18, 0))
        let o = Schedule.overlaps(in: [a, b, c])
        XCTAssertNotNil(o[a.id])
        XCTAssertNotNil(o[b.id])
        XCTAssertNil(o[c.id])
    }

    func testWeekdaysRepeatSkipsTheWeekend() throws {
        var t = dentist(T.date(9, 11, 8, 0)) // a Friday
        t.repeatRule = .weekdays
        let next = try XCTUnwrap(t.nextOccurrence(calendar: T.cal, now: T.now))
        XCTAssertEqual(T.hm(next.anchor), "09-14 08:00")
        XCTAssertTrue(next.steps.allSatisfy { !$0.isDone })
        XCTAssertNotEqual(next.id, t.id)
    }

    func testFormatting() {
        XCTAssertEqual(Fmt.minutes(15), "15 min")
        XCTAssertEqual(Fmt.minutes(60), "1 hr")
        XCTAssertEqual(Fmt.minutes(95), "1 hr 35 min")
        XCTAssertEqual(Fmt.day(T.date(9, 8, 9), now: T.now, calendar: T.cal), "Tomorrow")
        XCTAssertEqual(Fmt.until(T.now.addingTimeInterval(12 * 60), from: T.now), "in 12 min")
    }
}

@MainActor
final class StoreTests: XCTestCase {
    func tempURL() -> URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("runway-test-\(UUID().uuidString)/store.json")
    }

    func testSavesAndLoads() {
        let url = tempURL()
        let store = TaskStore(fileURL: url)
        store.calendar = T.cal
        store.add(RulesPlanner.makeTask(.init(title: "Dentist", rawText: "Dentist", anchor: T.date(9, 10, 8, 0)),
                                        prefs: Prefs(), now: T.now, calendar: T.cal))
        store.prefs[.shower] = 35
        store.saveNow()
        let reloaded = TaskStore(fileURL: url)
        XCTAssertEqual(reloaded.tasks.count, 1)
        XCTAssertEqual(reloaded.tasks.first?.steps.count, store.tasks.first?.steps.count)
        XCTAssertEqual(reloaded.prefs[.shower], 35)
    }

    func testFinishingARepeatingTaskPlansTheNextOne() throws {
        let store = TaskStore(fileURL: nil)
        store.calendar = T.cal
        var t = RulesPlanner.makeTask(.init(title: "Long run", rawText: "Long run", anchor: T.date(9, 11, 6, 0)),
                                      prefs: Prefs(), now: T.now, calendar: T.cal)
        t.repeatRule = .weekly
        store.add(t)
        for step in t.steps { store.setStep(step.id, of: t.id, done: true) }
        XCTAssertEqual(store.tasks.count, 2)
        let next = try XCTUnwrap(store.lastSpawned)
        XCTAssertEqual(T.hm(next.anchor), "09-18 06:00")
        XCTAssertTrue(store.task(t.id)!.isDone)
    }

    func testRememberedDurationMovesThePlanAndTheDefault() throws {
        let store = TaskStore(fileURL: nil)
        store.calendar = T.cal
        let t = RulesPlanner.makeTask(.init(title: "Dentist", rawText: "Dentist", anchor: T.date(9, 10, 8, 0), travelMinutes: 20),
                                      prefs: Prefs(), now: T.now, calendar: T.cal)
        store.add(t)
        let shower = try XCTUnwrap(t.steps.first { $0.prefKey == .shower })
        let wakeBefore = t.keyTimes.wake!
        store.setDuration(40, of: shower.id, in: t.id, remember: true)
        XCTAssertEqual(store.prefs[.shower], 40)
        XCTAssertLessThan(store.task(t.id)!.keyTimes.wake!, wakeBefore)
        XCTAssertEqual(T.hm(store.task(t.id)!.anchor), "09-10 08:00", "the appointment never moves")
    }

    func testUnreadableFileIsKeptAside() throws {
        let url = tempURL()
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data("not json".utf8).write(to: url)
        let store = TaskStore(fileURL: url)
        XCTAssertTrue(store.tasks.isEmpty)
        let files = try FileManager.default.contentsOfDirectory(atPath: url.deletingLastPathComponent().path)
        XCTAssertTrue(files.contains { $0.hasPrefix("store-unreadable-") })
    }
}

final class EditTests: XCTestCase {
    func smartRun() throws -> PlanTask {
        try SmartPlanner.decodePlan(fromText: runPlanJSON).makeTask(rawText: "run", now: T.now, calendar: T.cal)
    }

    func testMovingTheTimeSlidesASmartPlanWithoutAsking() async throws {
        let task = try smartRun()
        var edit = TaskEdit(task: task)
        edit.anchor = T.date(9, 12, 6, 0)
        edit.finishBy = T.date(9, 12, 9, 0)
        let net = FakeNetwork([])
        let engine = PlanningEngine(smart: SmartPlannerConfig(apiKey: "sk-ant-x"), prefs: Prefs(), calendar: T.cal, transport: net.transport)
        let moved = await engine.apply(edit, to: task, now: T.now)
        XCTAssertEqual(net.requests.count, 0)
        XCTAssertEqual(moved.steps.map(\.title), task.steps.map(\.title))
        XCTAssertEqual(T.hm(moved.anchor), "09-12 05:20")
        XCTAssertEqual(moved.id, task.id)
    }

    func testChangingTravelResizesTheTravelStep() async throws {
        let base = RulesPlanner.makeTask(.init(title: "Dentist", rawText: "Dentist", anchor: T.date(9, 10, 8, 0), travelMinutes: 20),
                                         prefs: Prefs(), now: T.now, calendar: T.cal)
        var smart = base
        smart.source = .smart
        var edit = TaskEdit(task: smart)
        edit.travelMinutes = 40
        let engine = PlanningEngine(smart: SmartPlannerConfig(), prefs: Prefs(), calendar: T.cal)
        let moved = await engine.apply(edit, to: smart, now: T.now)
        let travel = try XCTUnwrap(moved.steps.first { $0.kind == .travel })
        XCTAssertTrue(travel.title.contains("40 min + 8 min traffic"), travel.title)
        // 48 minutes, plus the slack that puts "leave" on a 5-minute mark.
        XCTAssertEqual(travel.durationMinutes, 50)
        XCTAssertEqual(T.cal.component(.minute, from: moved.keyTimes.leave!) % 5, 0)
        XCTAssertLessThan(moved.keyTimes.leave!, smart.keyTimes.leave!)
    }

    func testStructuralEditOfflineRebuildsAndKeepsTicks() async throws {
        var task = RulesPlanner.makeTask(.init(title: "Haircut", rawText: "Haircut", anchor: T.date(9, 10, 15, 0), travelMinutes: 10),
                                         prefs: Prefs(), now: T.now, calendar: T.cal)
        let doorIndex = try XCTUnwrap(task.steps.firstIndex { $0.title.hasPrefix("Out the door") })
        let first = task.steps[doorIndex]
        task.steps[doorIndex].isDone = true
        var edit = TaskEdit(task: task)
        edit.needsGetReady = true
        let engine = PlanningEngine(smart: SmartPlannerConfig(), prefs: Prefs(), calendar: T.cal)
        let rebuilt = await engine.apply(edit, to: task, now: T.now)
        XCTAssertEqual(rebuilt.id, task.id)
        XCTAssertTrue(rebuilt.steps.contains { $0.title == "Shower" })
        XCTAssertEqual(rebuilt.steps.first { $0.title == first.title }?.isDone, true)
    }
}
