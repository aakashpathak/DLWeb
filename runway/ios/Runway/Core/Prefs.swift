import Foundation

/// "How long does it really take you?" The user tunes these; plans use them.
enum PrefKey: String, Codable, CaseIterable, Identifiable, Sendable {
    case wakeUpBuffer, bathroom, shower, dress, breakfast, meal, windDown, outTheDoor, arriveEarly, trafficPct, defaultTravel

    var id: String { rawValue }

    var label: String {
        switch self {
        case .wakeUpBuffer: "Wake up + snooze"
        case .bathroom: "Bathroom & meds"
        case .shower: "Shower"
        case .dress: "Get dressed"
        case .breakfast: "Breakfast"
        case .meal: "Lunch or dinner"
        case .windDown: "Stop & switch tasks"
        case .outTheDoor: "Shoes, keys, out the door"
        case .arriveEarly: "Arrive early by"
        case .trafficPct: "Traffic padding"
        case .defaultTravel: "Travel when unsure"
        }
    }

    var symbol: String {
        switch self {
        case .wakeUpBuffer: "alarm"
        case .bathroom: "drop"
        case .shower: "shower"
        case .dress: "tshirt"
        case .breakfast: "cup.and.saucer"
        case .meal: "fork.knife"
        case .windDown: "arrow.triangle.swap"
        case .outTheDoor: "door.left.hand.open"
        case .arriveEarly: "mappin.and.ellipse"
        case .trafficPct: "car.rear"
        case .defaultTravel: "car"
        }
    }

    var defaultValue: Int {
        switch self {
        case .wakeUpBuffer: 15
        case .bathroom: 10
        case .shower: 20
        case .dress: 10
        case .breakfast: 15
        case .meal: 20
        case .windDown: 10
        case .outTheDoor: 10
        case .arriveEarly: 10
        case .trafficPct: 20
        case .defaultTravel: 20
        }
    }

    var isPercent: Bool { self == .trafficPct }
    var range: ClosedRange<Int> { isPercent ? 0...100 : 0...240 }
    var increment: Int { 5 }
}

struct Prefs: Codable, Equatable, Sendable {
    var minutes: [String: Int] = [:]

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        minutes = (try? c.decodeIfPresent([String: Int].self, forKey: .minutes)) ?? [:]
    }

    subscript(_ key: PrefKey) -> Int {
        get { minutes[key.rawValue] ?? key.defaultValue }
        set { minutes[key.rawValue] = newValue }
    }

    func display(_ key: PrefKey) -> String {
        key.isPercent ? "\(self[key])%" : Fmt.minutes(self[key])
    }
}
