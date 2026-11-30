import Foundation
import XCTest
@testable import RunwayCore

/// Every test runs in Seattle time on Monday, Sept 7 2026 at 3:00 PM, whatever the machine's zone.
enum T {
    static var cal: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "America/Los_Angeles")!
        c.locale = Locale(identifier: "en_US_POSIX")
        return c
    }()

    static func date(_ month: Int, _ day: Int, _ hour: Int = 0, _ minute: Int = 0, year: Int = 2026) -> Date {
        cal.date(from: DateComponents(year: year, month: month, day: day, hour: hour, minute: minute))!
    }

    static let now = date(9, 7, 15, 0)

    static func hm(_ d: Date?) -> String {
        guard let d else { return "nil" }
        let c = cal.dateComponents([.month, .day, .hour, .minute], from: d)
        return String(format: "%02d-%02d %02d:%02d", c.month!, c.day!, c.hour!, c.minute!)
    }

    static func weekday(_ d: Date?) -> Int { d.map { cal.component(.weekday, from: $0) } ?? -1 }
}

/// A fake network that records requests and plays back canned responses.
final class FakeNetwork: @unchecked Sendable {
    var responses: [(Int, String)]
    private(set) var requests: [URLRequest] = []
    private let lock = NSLock()

    init(_ responses: [(Int, String)]) { self.responses = responses }

    var transport: SmartPlanner.Transport {
        { [self] request in
            let (status, body) = self.lock.withLock {
                self.requests.append(request)
                return self.responses.isEmpty ? (500, "{}") : self.responses.removeFirst()
            }
            let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
            return (Data(body.utf8), response)
        }
    }

    func body(_ i: Int) -> [String: Any] {
        guard i < requests.count, let data = requests[i].httpBody,
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return [:] }
        return json
    }

    static func message(_ planJSON: String) -> String {
        let object: [String: Any] = [
            "type": "message",
            "stop_reason": "end_turn",
            "content": [["type": "thinking", "thinking": "", "signature": "x"], ["type": "text", "text": planJSON]],
        ]
        let data = try! JSONSerialization.data(withJSONObject: object)
        return String(decoding: data, as: UTF8.self)
    }
}

let runPlanJSON = #"""
{"title":"Weekly 12-mile run","kind":"timed","anchor":"2026-09-11T06:00","finishBy":"2026-09-11T09:00","deadline":null,"location":null,"travelMin":null,"repeat":"weekly","summary":"Run at 6am, reset before work","questions":[],
 "steps":[
  {"title":"Lay out kit, charge watch, set alarm","durationMin":10,"when":"night_before","kind":"prep"},
  {"title":"Wake up","durationMin":15,"when":"before","kind":"wake"},
  {"title":"Bathroom, water, small snack","durationMin":15,"when":"before","kind":"prep"},
  {"title":"Kit on: shoes, watch, keys","durationMin":15,"when":"before","kind":"transition"},
  {"title":"Run 12 miles","durationMin":180,"when":"anchor","kind":"anchor"},
  {"title":"Stretch, shower, breakfast","durationMin":40,"when":"after","kind":"prep"}]}
"""#
