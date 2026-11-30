import XCTest
@testable import RunwayCore

final class ParserTests: XCTestCase {
    func parse(_ s: String) -> ParsedTask { TaskParser.parse(s, now: T.now, calendar: T.cal) }

    func testTimeWeekdayAndTravel() {
        let r = parse("Dentist Thursday at 8am, it's 45 minutes away")
        XCTAssertEqual(T.weekday(r.anchor), 5)
        XCTAssertEqual(T.hm(r.anchor), "09-10 08:00")
        XCTAssertEqual(r.travelMinutes, 45)
        XCTAssertEqual(r.title, "Dentist")
    }

    func testTomorrowEveningWithPlace() {
        let r = parse("Dinner with Sam at Canlis tomorrow at 6:30 pm")
        XCTAssertEqual(T.hm(r.anchor), "09-08 18:30")
        XCTAssertEqual(r.location, "Canlis")
        XCTAssertEqual(r.title, "Dinner with Sam")
    }

    func testPastTimeRollsToTomorrow() {
        XCTAssertEqual(T.hm(parse("Call the bank at 9am").anchor), "09-08 09:00")
    }

    func testOpenEndedTask() {
        let r = parse("Get my oil changed")
        XCTAssertNil(r.anchor)
        XCTAssertEqual(TaskCategory.classify(r.title).id, "car")
    }

    func testNextMondayFromMonday() {
        XCTAssertEqual(T.hm(parse("Gym next monday at 7am").anchor), "09-14 07:00")
    }

    func testMonthDayAndHourAway() {
        let r = parse("Flight on Oct 3 at 6am, airport is an hour away")
        XCTAssertEqual(T.hm(r.anchor), "10-03 06:00")
        XCTAssertEqual(r.travelMinutes, 60)
    }

    func testByFridayIsADeadline() {
        let r = parse("Get my oil changed by Friday")
        XCTAssertNil(r.anchor)
        XCTAssertEqual(T.weekday(r.deadline), 6)
        XCTAssertEqual(r.title, "Get my oil changed")
    }

    func testTomorrowMorningHalfAnHour() {
        let r = parse("Dentist tomorrow morning, half an hour away")
        XCTAssertEqual(T.hm(r.anchor), "09-08 09:00")
        XCTAssertEqual(r.travelMinutes, 30)
        XCTAssertEqual(r.title, "Dentist")
    }

    func testEndOfWeekDeadline() {
        let r = parse("Finish taxes by end of week")
        XCTAssertEqual(T.hm(r.deadline), "09-11 21:00")
        XCTAssertEqual(r.title, "Finish taxes")
    }

    func testSpokenAddPrefixIsDropped() {
        let r = parse("Add I want to run 34 miles for my birthday")
        XCTAssertTrue(r.title.hasPrefix("Run 34 miles"), r.title)
    }

    func testBareAtThreeIsAfternoon() {
        let r = parse("Meet Sam at Starbucks at 3")
        XCTAssertEqual(T.hm(r.anchor), "09-07 15:00")
        XCTAssertTrue(r.hints.contains(.guessedAmPm))
        XCTAssertEqual(r.location, "Starbucks")
    }

    func testEveryCategoryPatternCompiles() {
        for c in TaskCategory.all { _ = "x".matches(c.pattern) }
    }
}
