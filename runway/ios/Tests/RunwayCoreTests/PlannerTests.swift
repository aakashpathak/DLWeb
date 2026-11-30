import XCTest
@testable import RunwayCore

final class LayoutTests: XCTestCase {
    func testBackwardsWithFiveMinuteMarks() {
        let steps = [
            PlanStep(title: "Wake up", durationMinutes: 15, phase: .before, kind: .wake),
            PlanStep(title: "Bathroom", durationMinutes: 10, phase: .before, kind: .prep),
            PlanStep(title: "Shower", durationMinutes: 22, phase: .before, kind: .prep),
            PlanStep(title: "Drive", durationMinutes: 53, phase: .before, kind: .travel),
            PlanStep(title: "Dentist", durationMinutes: 60, phase: .anchor, kind: .anchor),
        ]
        let r = PlanLayout.layout(steps, anchor: T.date(9, 10, 8, 0), finishBy: nil, calendar: T.cal)
        let byTitle = Dictionary(uniqueKeysWithValues: r.steps.map { ($0.title, $0) })
        XCTAssertEqual(T.hm(byTitle["Drive"]?.startAt), "09-10 07:05") // 7:07 floored
        XCTAssertEqual(byTitle["Drive"]?.durationMinutes, 55)
        XCTAssertEqual(T.hm(byTitle["Shower"]?.startAt), "09-10 06:43")
        XCTAssertEqual(T.hm(byTitle["Wake up"]?.startAt), "09-10 06:15") // 6:18 floored
        XCTAssertEqual(T.hm(byTitle["Dentist"]?.startAt), "09-10 08:00")
        // Every step ends exactly where the next begins.
        for (a, b) in zip(r.steps, r.steps.dropFirst()) { XCTAssertEqual(a.endAt, b.startAt) }
    }

    func testFinishByMovesTheWholeDayEarlier() {
        let steps = [
            PlanStep(title: "Wake up", durationMinutes: 15, phase: .before, kind: .wake),
            PlanStep(title: "Run 12 miles", durationMinutes: 180, phase: .anchor, kind: .anchor),
            PlanStep(title: "Shower and eat", durationMinutes: 40, phase: .after, kind: .prep),
        ]
        let r = PlanLayout.layout(steps, anchor: T.date(9, 11, 6, 0), finishBy: T.date(9, 11, 9, 0), calendar: T.cal)
        XCTAssertEqual(T.hm(r.endsAt), "09-11 09:00")
        XCTAssertEqual(T.hm(r.anchor), "09-11 05:20")
        XCTAssertEqual(r.shiftedMinutes, 40)
        XCTAssertEqual(T.hm(r.steps.first?.startAt), "09-11 05:05")
    }

    func testNightBeforeIsNinePmTheEveningBefore() {
        let steps = [
            PlanStep(title: "Pack", durationMinutes: 30, phase: .nightBefore, kind: .prep),
            PlanStep(title: "Lay out clothes", durationMinutes: 10, phase: .nightBefore, kind: .prep),
            PlanStep(title: "Wake up", durationMinutes: 15, phase: .before, kind: .wake),
            PlanStep(title: "Flight", durationMinutes: 120, phase: .anchor, kind: .anchor),
        ]
        let r = PlanLayout.layout(steps, anchor: T.date(9, 11, 6, 0), finishBy: nil, calendar: T.cal)
        XCTAssertEqual(T.hm(r.steps[0].startAt), "09-10 21:00")
        XCTAssertEqual(T.hm(r.steps[1].startAt), "09-10 21:30")
    }

    func testExtraAnchorsBecomeAfterSteps() {
        let steps = [
            PlanStep(title: "A", durationMinutes: 30, phase: .anchor, kind: .anchor),
            PlanStep(title: "B", durationMinutes: 30, phase: .anchor, kind: .anchor),
        ]
        let r = PlanLayout.layout(steps, anchor: T.date(9, 11, 10, 0), finishBy: nil, calendar: T.cal)
        XCTAssertEqual(r.steps.filter { $0.phase == .anchor }.count, 1)
        XCTAssertEqual(T.hm(r.steps.last?.startAt), "09-11 10:30")
    }
}

final class RulesPlannerTests: XCTestCase {
    func plan(_ title: String, _ anchor: Date?, travel: Int? = nil, prefs: Prefs = Prefs()) -> PlanTask {
        RulesPlanner.makeTask(.init(title: title, rawText: title, anchor: anchor, travelMinutes: travel),
                              prefs: prefs, now: T.now, calendar: T.cal)
    }

    func testMorningAppointmentPlansBackwards() {
        let t = plan("Doctor appointment", T.date(9, 10, 8, 0), travel: 45)
        let k = t.keyTimes
        XCTAssertEqual(T.hm(k.leave), "09-10 06:55") // 45 + 9 traffic + 10 early → 6:56, floored
        XCTAssertNotNil(k.wake)
        XCTAssertLessThan(k.wake!, k.leave!)
        XCTAssertTrue(t.steps.contains { $0.phase == .nightBefore })
        XCTAssertEqual(t.steps.last?.kind, .anchor)
        let timed = t.dayOfSteps
        for (a, b) in zip(timed, timed.dropFirst()) { XCTAssertEqual(a.endAt, b.startAt) }
    }

    func testAfternoonHasNoWakeUpButStopsYou() {
        let t = plan("Haircut", T.date(9, 10, 15, 0), travel: 15)
        XCTAssertFalse(t.steps.contains { $0.kind == .wake })
        XCTAssertTrue(t.steps.contains { $0.title.hasPrefix("Stop what") })
    }

    func testCallAtHomeHasNoTravel() {
        let t = plan("Call the insurance company", T.date(9, 10, 15, 0))
        XCTAssertFalse(t.steps.contains { $0.kind == .travel })
    }

    func testLongerShowerMeansEarlierWake() {
        var slow = Prefs()
        slow[.shower] = 40
        let a = plan("Dentist", T.date(9, 10, 8, 0), travel: 20)
        let b = plan("Dentist", T.date(9, 10, 8, 0), travel: 20, prefs: slow)
        XCTAssertLessThan(b.keyTimes.wake!, a.keyTimes.wake!)
    }

    func testDinnerDoesNotAddAMealFirst() {
        let t = plan("Dinner with Sam", T.date(9, 7, 18, 30), travel: 25)
        XCTAssertFalse(t.steps.contains { $0.title.hasPrefix("Eat something") })
        XCTAssertEqual(t.keyTimes.leave.map { T.cal.component(.minute, from: $0) % 5 }, 0)
    }

    func testProjectEndsWithPickATime() {
        let t = plan("Get my oil changed", nil)
        XCTAssertNil(t.anchor)
        XCTAssertEqual(t.steps.last?.kind, .setTime)
        XCTAssertTrue(t.steps.allSatisfy { $0.startAt == nil })
        XCTAssertTrue(t.steps.first!.title.contains("oil change near me"))
    }
}
