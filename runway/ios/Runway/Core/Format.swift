import Foundation

/// Human-friendly times and durations, in the person's locale.
enum Fmt {
    private static var cache: [String: DateFormatter] = [:]
    private static let lock = NSLock()

    private static func formatter(template: String, calendar: Calendar, locale: Locale) -> DateFormatter {
        let key = "\(template)|\(calendar.timeZone.identifier)|\(locale.identifier)"
        lock.lock()
        defer { lock.unlock() }
        if let f = cache[key] { return f }
        let f = DateFormatter()
        f.calendar = calendar
        f.timeZone = calendar.timeZone
        f.locale = locale
        f.setLocalizedDateFormatFromTemplate(template)
        cache[key] = f
        return f
    }

    /// "5:30 AM"
    static func time(_ date: Date, calendar: Calendar = .current, locale: Locale = .current) -> String {
        formatter(template: "jmm", calendar: calendar, locale: locale).string(from: date)
    }

    /// "15 min", "1 hr", "1 hr 30 min"
    static func minutes(_ m: Int) -> String {
        if m < 60 { return "\(m) min" }
        let h = m / 60, r = m % 60
        return r == 0 ? "\(h) hr" : "\(h) hr \(r) min"
    }

    /// "Today", "Tomorrow", "Thursday", "Thu, Dec 3"
    static func day(_ date: Date, now: Date, calendar: Calendar = .current, locale: Locale = .current) -> String {
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: now), to: calendar.startOfDay(for: date)).day ?? 0
        switch days {
        case 0: return "Today"
        case 1: return "Tomorrow"
        case -1: return "Yesterday"
        case 2...6: return formatter(template: "EEEE", calendar: calendar, locale: locale).string(from: date)
        default: return formatter(template: "EEEMMMd", calendar: calendar, locale: locale).string(from: date)
        }
    }

    /// "Today 8:00 AM"
    static func dayAndTime(_ date: Date, now: Date, calendar: Calendar = .current, locale: Locale = .current) -> String {
        "\(day(date, now: now, calendar: calendar, locale: locale)) \(time(date, calendar: calendar, locale: locale))"
    }

    /// "in 1 hr 55 min", "in 12 min", "now"
    static func until(_ date: Date, from now: Date) -> String {
        let mins = Int((date.timeIntervalSince(now) / 60).rounded(.up))
        return mins <= 0 ? "now" : "in " + minutes(mins)
    }
}
