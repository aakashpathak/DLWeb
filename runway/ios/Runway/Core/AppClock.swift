import Foundation

/// The one source of "now" for the whole app, so screenshots and tests can pin time.
enum AppClock {
    /// When set, the clock starts at this moment and then runs forward in real time.
    static var pinnedStart: Date? {
        didSet { pinnedAt = Date() }
    }
    private static var pinnedAt = Date()

    static var isPinned: Bool { pinnedStart != nil }

    static var now: Date {
        guard let start = pinnedStart else { return Date() }
        return start.addingTimeInterval(Date().timeIntervalSince(pinnedAt))
    }
}
