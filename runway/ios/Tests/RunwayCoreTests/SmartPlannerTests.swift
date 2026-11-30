import XCTest
@testable import RunwayCore

final class SmartPlannerTests: XCTestCase {
    func planner(_ net: FakeNetwork) -> SmartPlanner {
        SmartPlanner(config: SmartPlannerConfig(apiKey: "sk-ant-test"), transport: net.transport)
    }

    func testRequestFollowsTheApiRules() async throws {
        let net = FakeNetwork([(200, FakeNetwork.message(runPlanJSON))])
        _ = try await planner(net).plan(text: "Run 12 miles", prefs: Prefs(), now: T.now, calendar: T.cal)
        let request = try XCTUnwrap(net.requests.first)
        XCTAssertEqual(request.value(forHTTPHeaderField: "anthropic-version"), "2026-10-21")
        XCTAssertEqual(request.value(forHTTPHeaderField: "anthropic-beta"), "server-side-fallback-2026-07-01")
        XCTAssertEqual(request.value(forHTTPHeaderField: "x-api-key"), "sk-ant-test")
        let body = net.body(0)
        XCTAssertEqual(body["model"] as? String, "claude-sonnet-5-5")
        XCTAssertNil(body["thinking"], "Sonnet 5.5 rejects disabled thinking; leave it adaptive")
        XCTAssertNil(body["temperature"])
        XCTAssertEqual(body["fallbacks"] as? String, "default")
        let output = try XCTUnwrap(body["output_config"] as? [String: Any])
        XCTAssertEqual(output["effort"] as? String, "low")
        let format = try XCTUnwrap(output["format"] as? [String: Any])
        XCTAssertEqual(format["type"] as? String, "json_schema")
        XCTAssertFalse(PlanPrompt.schemaJSON.contains("minimum"), "structured outputs don't support numeric constraints")
        XCTAssertFalse(PlanPrompt.schemaJSON.contains("maxLength"))
        // The system prompt is stable (cacheable); "now" goes in the user message.
        let system = try XCTUnwrap((body["system"] as? [[String: Any]])?.first?["text"] as? String)
        XCTAssertFalse(system.contains("Now:"))
        let user = try XCTUnwrap((body["messages"] as? [[String: Any]])?.first?["content"] as? String)
        XCTAssertTrue(user.contains("Now: Monday 2026-09-07 15:00 (America/Los_Angeles)"), user)
        XCTAssertTrue(user.hasSuffix("Request: Run 12 miles"))
    }

    func testReplyBecomesAComputedTimeline() async throws {
        let net = FakeNetwork([(200, FakeNetwork.message(runPlanJSON))])
        let plan = try await planner(net).plan(text: "Run 12 miles", prefs: Prefs(), now: T.now, calendar: T.cal)
        let task = plan.makeTask(rawText: "Run 12 miles", now: T.now, calendar: T.cal)
        XCTAssertEqual(task.source, .smart)
        XCTAssertEqual(task.repeatRule, .weekly)
        XCTAssertEqual(T.hm(task.anchorRequested), "09-11 06:00")
        XCTAssertEqual(T.hm(task.anchor), "09-11 05:20", "ready by 9 means the 40-minute shower ends at 9:00")
        XCTAssertEqual(T.hm(task.endsAt), "09-11 09:00")
        XCTAssertEqual(T.hm(task.steps.first?.startAt), "09-10 21:00")
        XCTAssertEqual(task.summary, "Run, reset before work", "clock times are stripped from summaries")
        XCTAssertEqual(task.steps.first { $0.kind == .wake }?.prefKey, .wakeUpBuffer)
    }

    func testRejectedOptionsFallBackStepByStep() async throws {
        let bad = #"{"type":"error","error":{"type":"invalid_request_error","message":"nope"}}"#
        let fenced = "Here you go:\n```json\n" + runPlanJSON + "\n```"
        let net = FakeNetwork([(400, bad), (400, bad), (200, FakeNetwork.message(fenced))])
        let plan = try await planner(net).plan(text: "Run", prefs: Prefs(), now: T.now, calendar: T.cal)
        XCTAssertEqual(plan.steps.count, 6)
        XCTAssertEqual(net.requests.count, 3)
        XCTAssertNil(net.requests[1].value(forHTTPHeaderField: "anthropic-beta"))
        XCTAssertNil(net.body(1)["fallbacks"])
        let third = try XCTUnwrap(net.body(2)["output_config"] as? [String: Any])
        XCTAssertNil(third["format"])
        let system = try XCTUnwrap((net.body(2)["system"] as? [[String: Any]])?.first?["text"] as? String)
        XCTAssertTrue(system.contains("Reply with ONLY a JSON object"))
    }

    func testErrorsAreReadable() async {
        let net = FakeNetwork([(401, #"{"error":{"message":"invalid x-api-key"}}"#)])
        do {
            _ = try await planner(net).plan(text: "x", prefs: Prefs(), now: T.now, calendar: T.cal)
            XCTFail("should throw")
        } catch {
            XCTAssertEqual(error.localizedDescription, "That API key was rejected.")
        }
    }

    func testRefusalIsAnError() {
        let body = #"{"stop_reason":"refusal","content":[]}"#
        XCTAssertThrowsError(try SmartPlanner.parseMessage(Data(body.utf8))) { error in
            XCTAssertEqual(error as? SmartPlannerError, .refused)
        }
    }

    func testProjectReplyGetsPickATimeStep() throws {
        let json = #"{"title":"Oil change","kind":"project","anchor":null,"finishBy":null,"deadline":"2026-09-11","location":null,"travelMin":null,"repeat":"none","summary":"Book it this week","questions":[],"steps":[{"title":"Find a shop","durationMin":5,"when":"before","kind":"research"},{"title":"Book it","durationMin":5,"when":"before","kind":"action"}]}"#
        let task = try SmartPlanner.decodePlan(fromText: json).makeTask(rawText: "oil", now: T.now, calendar: T.cal)
        XCTAssertNil(task.anchor)
        XCTAssertEqual(task.steps.count, 3)
        XCTAssertEqual(task.steps.last?.kind, .setTime)
        XCTAssertEqual(T.hm(task.deadline), "09-11 21:00")
    }

    func testOfflineFallbackWhenTheKeyIsRejected() async {
        let net = FakeNetwork([(401, "{}")])
        let engine = PlanningEngine(smart: SmartPlannerConfig(apiKey: "sk-ant-x"), prefs: Prefs(), calendar: T.cal, transport: net.transport)
        let result = await engine.plan(text: "Dentist Thursday at 8am, 45 minutes away", now: T.now)
        XCTAssertEqual(result.task.source, .rules)
        XCTAssertEqual(result.task.note, "Planned offline. That API key was rejected.")
        XCTAssertNotNil(result.task.keyTimes.leave)
    }

    func testServerAddressCleanup() {
        XCTAssertEqual(SmartPlanner.serverBase("abc.trycloudflare.com/plan/")?.absoluteString, "https://abc.trycloudflare.com")
        XCTAssertEqual(SmartPlanner.serverBase("http://192.168.1.5:8787")?.absoluteString, "http://192.168.1.5:8787")
        XCTAssertNil(SmartPlanner.serverBase("  "))
    }
}
