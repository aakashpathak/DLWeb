import Foundation

/// Turns steps (phase + duration) into clock times. This is the only place in
/// the app that does time arithmetic for a plan, so "ready by 9" means 9:00.
///
/// - `before` steps run backwards from the anchor, in order.
/// - The `anchor` step starts at the anchor.
/// - `after` steps follow the anchor.
/// - `nightBefore` steps start at 9 PM the evening before the first step.
/// - Wake-up, leaving and the very first step land on 5-minute marks; the
///   rounding slack goes into that step, so nothing after it moves.
/// - If `finishBy` is set and the plan would run past it, the whole day moves
///   earlier in 5-minute steps until it fits.
enum PlanLayout {
    struct Result: Equatable {
        var steps: [PlanStep]
        var anchor: Date
        var endsAt: Date
        var shiftedMinutes: Int
    }

    static func layout(_ input: [PlanStep], anchor requested: Date, finishBy: Date?, calendar: Calendar) -> Result {
        var night = input.filter { $0.phase == .nightBefore }
        var before = input.filter { $0.phase == .before }
        var after = input.filter { $0.phase == .after }
        let anchors = input.filter { $0.phase == .anchor }
        var anchorStep = anchors.first ?? PlanStep(title: "Be there", durationMinutes: 60, phase: .anchor, kind: .anchor)
        anchorStep.kind = .anchor
        // Any extra "anchor" steps become plain steps right after the real one.
        let extraAnchors = anchors.dropFirst().map { step -> PlanStep in
            var s = step
            s.phase = .after
            s.kind = .action
            return s
        }
        after.insert(contentsOf: extraAnchors, at: 0)

        // Backwards from the anchor.
        var t = requested
        for i in before.indices.reversed() {
            t = t.addingTimeInterval(-TimeInterval(before[i].durationMinutes) * 60)
            if before[i].kind == .wake || before[i].kind == .travel || i == before.startIndex {
                let floored = floorToFiveMinutes(t, calendar: calendar)
                if floored < t {
                    before[i].durationMinutes += Int((t.timeIntervalSince(floored) / 60).rounded())
                    t = floored
                }
            }
            before[i].startAt = t
        }

        // Forward through the activity and anything after it.
        anchorStep.startAt = requested
        var end = requested.addingTimeInterval(TimeInterval(anchorStep.durationMinutes) * 60)
        for i in after.indices {
            after[i].startAt = end
            end = end.addingTimeInterval(TimeInterval(after[i].durationMinutes) * 60)
        }

        // "Done by" is a hard limit: slide the whole day earlier until it fits.
        var shift: TimeInterval = 0
        if let finishBy, end > finishBy {
            let over = end.timeIntervalSince(finishBy)
            shift = (over / 300).rounded(.up) * 300
            for i in before.indices { before[i].startAt = before[i].startAt?.addingTimeInterval(-shift) }
            anchorStep.startAt = anchorStep.startAt?.addingTimeInterval(-shift)
            for i in after.indices { after[i].startAt = after[i].startAt?.addingTimeInterval(-shift) }
            end = end.addingTimeInterval(-shift)
        }
        let anchor = requested.addingTimeInterval(-shift)

        // The night before: 9 PM the evening before the first step, one after another.
        let first = before.first?.startAt ?? anchor
        let previousDay = calendar.date(byAdding: .day, value: -1, to: calendar.startOfDay(for: first)) ?? first
        var nightAt = calendar.date(bySettingHour: 21, minute: 0, second: 0, of: previousDay) ?? previousDay
        for i in night.indices {
            night[i].startAt = nightAt
            nightAt = nightAt.addingTimeInterval(TimeInterval(night[i].durationMinutes) * 60)
        }

        return Result(steps: night + before + [anchorStep] + after, anchor: anchor, endsAt: end,
                      shiftedMinutes: Int((shift / 60).rounded()))
    }

    /// Rounds down to the previous :00, :05, :10 … in the calendar's time zone.
    static func floorToFiveMinutes(_ date: Date, calendar: Calendar) -> Date {
        let c = calendar.dateComponents([.minute, .second, .nanosecond], from: date)
        let extraMinutes = (c.minute ?? 0) % 5
        let extraSeconds = Double(extraMinutes * 60 + (c.second ?? 0)) + Double(c.nanosecond ?? 0) / 1_000_000_000
        return date.addingTimeInterval(-extraSeconds)
    }
}
