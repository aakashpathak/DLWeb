import Foundation

/// What the offline parser could pull out of a sentence like
/// "Dentist Thursday at 8am, it's 45 minutes away".
struct ParsedTask: Equatable, Sendable {
    enum Hint: String, Sendable {
        case guessedAmPm, vagueTime, vagueDate, noTime, deadline
    }

    var title: String
    var anchor: Date?
    var travelMinutes: Int?
    var location: String?
    var deadline: Date?
    var hints: Set<Hint> = []
}

/// Deliberately small and forgiving. It only runs when smart planning is off
/// or unreachable; the smart planner reads the full sentence instead.
enum TaskParser {
    private static let weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
    private static let months = ["january", "february", "march", "april", "may", "june", "july", "august",
                                 "september", "october", "november", "december"]
    private static let numberWords: [String: Double] = [
        "a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
        "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15, "twenty": 20,
        "thirty": 30, "forty": 40, "fortyfive": 45, "forty-five": 45, "fifty": 50, "sixty": 60,
        "half": 0.5, "ninety": 90,
    ]
    private static let numberPattern =
        #"(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|forty[- ]five|fifty|sixty|ninety|half)"#

    static func number(_ s: String?) -> Double? {
        guard let s else { return nil }
        let key = s.lowercased().replacingOccurrences(of: " ", with: "")
        if let n = numberWords[key] { return n }
        return Double(s)
    }

    static func parse(_ input: String, now: Date, calendar: Calendar = .current) -> ParsedTask {
        var text = " " + input.collapsedSpaces + " "
        var out = ParsedTask(title: "")

        // Spoken leftovers like "Add I want to…" or "New task: …"
        text = text.replacingPattern(#"^\s*(?:add|new|create)\s+(?:a\s+)?task\s*(?::|to)?\s*"#, with: " ")
        text = text.replacingPattern(#"^\s*add\s+(?=i\s)"#, with: " ")

        // Normalize spoken durations.
        text = text.replacingPattern(#"\bhalf an hour\b"#, with: "30 minutes")
        text = text.replacingPattern(#"\ban hour and a half\b"#, with: "90 minutes")
        while let m = text.firstMatch(#"\b(\d+)\s*(?:and a half|\.5)\s*hours?\b"#),
              let n = Int(m.group(1) ?? "") {
            text = text.replacing(m, with: "\(n * 60 + 30) minutes")
        }

        // Travel time: "45 minutes away", "a 30 min drive", "takes 20 minutes to get there".
        let travelPatterns = [
            #"\b(?:it'?s|its|about|around|which is|that'?s)?\s*"# + numberPattern
                + #"\s*(?:and a half\s*)?(hours?|hrs?|h|minutes?|mins?|m)\s*(?:drive|away|drive away|from (?:here|home|me)|to get there|commute|ride)\b"#,
            #"\b(?:a|an)?\s*"# + numberPattern + #"[- ]?(hour|hr|minute|min)\s*(drive|ride|walk|commute)\b"#,
            #"\b(?:takes|take)\s*"# + numberPattern + #"\s*(hours?|hrs?|minutes?|mins?)\b"#,
        ]
        for pattern in travelPatterns {
            guard let m = text.firstMatch(pattern) else { continue }
            if let n = number(m.group(1)), let unit = m.group(2)?.lowercased() {
                let half = m.value.lowercased().contains("and a half") ? 30.0 : 0
                out.travelMinutes = Int((unit.hasPrefix("h") ? n * 60 + half : n).rounded())
                text = text.replacing(m)
            }
            break
        }

        // Explicit time of day.
        var hour: Int?
        var minute = 0
        var hasTime = false
        if let m = text.firstMatch(#"\b(noon|midday)\b"#) {
            hour = 12; hasTime = true; text = text.replacing(m)
        } else if let m = text.firstMatch(#"\bmidnight\b"#) {
            hour = 0; hasTime = true; text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(?:at|by|@|around|for)?\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?=\W)"#),
                  let h = Int(m.group(1) ?? "") {
            var h24 = h % 12
            if (m.group(3) ?? "").lowercased().hasPrefix("p") { h24 += 12 }
            hour = h24; minute = Int(m.group(2) ?? "") ?? 0; hasTime = true; text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(\d{1,2})(?::(\d{2}))?\s*(?:o'?clock)?\s+in the (morning|afternoon|evening)\b"#),
                  let h = Int(m.group(1) ?? "") {
            var h24 = h % 12
            if (m.group(3) ?? "").lowercased() != "morning" { h24 += 12 }
            hour = h24; minute = Int(m.group(2) ?? "") ?? 0; hasTime = true; text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(?:at|by|@|around)\s+(\d{1,2})(?::(\d{2}))?\b(?!\s*(?:min|minutes|hours?|hrs?|days?|weeks?|st|nd|rd|th|/|-|am|pm))"#),
                  let h = Int(m.group(1) ?? "") {
            // A bare "at 6": 1–6 is almost always afternoon or evening.
            hour = (1...6).contains(h) ? h + 12 : h
            minute = Int(m.group(2) ?? "") ?? 0; hasTime = true; text = text.replacing(m)
            out.hints.insert(.guessedAmPm)
        } else if let m = text.firstMatch(#"\b(\d{1,2}):(\d{2})\b"#), let h = Int(m.group(1) ?? "") {
            hour = h; minute = Int(m.group(2) ?? "") ?? 0; hasTime = true; text = text.replacing(m)
        }

        // Vague times of day, only when no clock time was said.
        if !hasTime {
            for (word, h) in [("morning", 9), ("afternoon", 14), ("evening", 18), ("tonight", 18)] {
                guard let m = text.firstMatch(#"\b(this|tomorrow|in the)?\s*("# + word + #")\b"#) else { continue }
                hour = h
                out.hints.insert(.vagueTime)
                let keepTomorrow = (m.group(1) ?? "").lowercased() == "tomorrow"
                if let phrase = text.firstMatch(#"\b(in the|this|tomorrow)\s+"# + word + #"\b"#) {
                    text = text.replacing(phrase, with: keepTomorrow ? " tomorrow " : " ")
                }
                if let lone = text.firstMatch(#"(?<!\w)"# + word + #"\b"#) {
                    text = text.replacing(lone)
                }
                break
            }
        }

        let base = calendar.startOfDay(for: now)
        func addDays(_ n: Int) -> Date { calendar.date(byAdding: .day, value: n, to: base) ?? base }
        func at(_ day: Date, _ h: Int, _ m: Int) -> Date {
            calendar.date(bySettingHour: h, minute: m, second: 0, of: day) ?? day
        }

        // "by tomorrow", "by end of week": a deadline, not an appointment.
        if !hasTime, hour == nil, let m = text.firstMatch(#"\bby\s+(tomorrow|tonight|end of (?:the )?(?:day|week)|eod|eow)\b"#) {
            let what = (m.group(1) ?? "").lowercased()
            let day: Date
            if what.contains("week") || what == "eow" {
                let todayIndex = calendar.component(.weekday, from: base) - 1
                let toFriday = (5 - todayIndex + 7) % 7
                day = addDays(toFriday == 0 ? 7 : toFriday)
            } else if what == "tomorrow" {
                day = addDays(1)
            } else {
                day = addDays(0)
            }
            out.deadline = at(day, 21, 0)
            out.hints.insert(.deadline)
            text = text.replacing(m)
        }

        // The day.
        var date: Date?
        if let m = text.firstMatch(#"\bday after tomorrow\b"#) {
            date = addDays(2); text = text.replacing(m)
        } else if let m = text.firstMatch(#"\btomorrow\b"#) {
            date = addDays(1); text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(today|tonight|this (?:morning|afternoon|evening))\b"#) {
            date = addDays(0); text = text.replacing(m)
        } else if let m = text.firstMatch(#"\bin\s+(\d+|a|an|two|three|four|five|six|seven|ten)\s+(days?|weeks?)\b"#) {
            let n = Int(number(m.group(1)) ?? 1)
            let isWeeks = (m.group(2) ?? "").lowercased().hasPrefix("w")
            date = addDays(isWeeks ? n * 7 : n); text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(by\s+|on\s+|this\s+|next\s+|coming\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b"#) {
            let prefix = (m.group(1) ?? "").lowercased().trimmed
            let name = (m.group(2) ?? "").lowercased()
            let target = weekdays.firstIndex { $0.hasPrefix(String(name.prefix(3))) } ?? 0
            let today = calendar.component(.weekday, from: base) - 1
            var diff = (target - today + 7) % 7
            if prefix == "next" {
                diff = diff == 0 ? 7 : diff + 7
            } else if diff == 0 && prefix != "this" {
                if hasTime, let h = hour {
                    if at(base, h, minute) < now { diff = 7 }
                } else {
                    diff = 7
                }
            }
            let day = addDays(diff)
            text = text.replacing(m)
            if prefix == "by" && !hasTime {
                out.deadline = at(day, 21, 0)
                out.hints.insert(.deadline)
            } else {
                date = day
            }
        } else if let m = text.firstMatch(#"\b(?:on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b"#),
                  let day = Int(m.group(2) ?? "") {
            date = monthDay(month: m.group(1) ?? "", day: day, base: base, calendar: calendar)
            text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b"#),
                  let day = Int(m.group(1) ?? "") {
            date = monthDay(month: m.group(2) ?? "", day: day, base: base, calendar: calendar)
            text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(?:on\s+)?(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?\b"#),
                  let month = Int(m.group(1) ?? ""), let day = Int(m.group(2) ?? "") {
            let thisYear = calendar.component(.year, from: base)
            var year = thisYear
            if let y = m.group(3), let yy = Int(y) { year = y.count == 2 ? 2000 + yy : yy }
            var found = calendar.date(from: DateComponents(year: year, month: month, day: day))
            if m.group(3) == nil, let f = found, f < base {
                found = calendar.date(from: DateComponents(year: year + 1, month: month, day: day))
            }
            date = found
            text = text.replacing(m)
        } else if let m = text.firstMatch(#"\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b"#), let day = Int(m.group(1) ?? "") {
            let c = calendar.dateComponents([.year, .month], from: base)
            var found = calendar.date(from: DateComponents(year: c.year, month: c.month, day: day))
            if let f = found, f < base { found = calendar.date(byAdding: .month, value: 1, to: f) }
            date = found
            text = text.replacing(m)
        } else if let m = text.firstMatch(#"\bnext week\b"#) {
            date = addDays(7); out.hints.insert(.vagueDate); text = text.replacing(m)
        }

        if let h = hour {
            var day = date ?? addDays(0)
            if date == nil && at(day, h, minute) < now { day = addDays(1) } // "at 8am" said at 3pm means tomorrow
            out.anchor = at(day, h, minute)
        } else if let day = date {
            out.anchor = at(day, 9, 0)
            out.hints.insert(.noTime)
        }

        // Place: "at Canlis", "to the airport", "in Bellevue".
        text = text.replacingPattern(#"[\s,.]+$"#, with: "") + " "
        if let m = text.firstMatch(#"\b(?:at|in|to)\s+(the\s+)?([A-Z][\w'&.-]*(?:\s+[A-Z][\w'&.-]*){0,3})\b"#, caseInsensitive: false) {
            out.location = (m.group(1) ?? "") + (m.group(2) ?? "")
            let phrase = m.value.trimmed
            if phrase.lowercased().hasPrefix("at ") && text.trimmed.hasSuffix(phrase) {
                text = text.replacing(m) // "Dinner with Sam at Canlis" → title "Dinner with Sam"
            }
        } else if let m = text.firstMatch(#"\b(?:at|to)\s+the\s+([a-z][\w'-]*(?:\s+[a-z][\w'-]*)?)\b"#) {
            out.location = "the " + (m.group(1) ?? "")
        }

        // Title: what's left, tidied.
        var title = text.collapsedSpaces
        title = title.replacingPattern(#"^(?:i (?:have|need|want|got) to|i(?:'ve| have) got to|i gotta|gotta|need to|have to|remind me to|remember to|please)\s+"#, with: "")
        title = title.replacingPattern(#"[,\s]+(?:at|on|by|around|for)\s*$"#, with: "")
        title = title.replacingPattern(#"^[,.\s]+|[,.\s]+$"#, with: "")
        title = title.replacingPattern(#"\s+,"#, with: ",").collapsedSpaces
        if let first = title.first { title = first.uppercased() + title.dropFirst() }
        out.title = title.isEmpty ? input.trimmed : title
        return out
    }

    private static func monthDay(month: String, day: Int, base: Date, calendar: Calendar) -> Date? {
        guard let index = months.firstIndex(where: { $0.hasPrefix(String(month.lowercased().prefix(3))) }) else { return nil }
        let year = calendar.component(.year, from: base)
        guard let found = calendar.date(from: DateComponents(year: year, month: index + 1, day: day)) else { return nil }
        return found < base ? calendar.date(byAdding: .year, value: 1, to: found) : found
    }
}
