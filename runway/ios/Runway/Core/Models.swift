import Foundation

/// What a step is, so the app can pick icons, colors and notification wording.
enum StepKind: String, Codable, CaseIterable, Sendable {
    case wake, prep, transition, travel, buffer, anchor, research, action, setTime
}

/// Where a step sits relative to the main activity. The layout engine turns
/// phases + durations into clock times; nobody else does time arithmetic.
enum StepPhase: String, Codable, Sendable {
    case nightBefore = "night_before"
    case before
    case anchor
    case after
}

enum RepeatRule: String, Codable, CaseIterable, Identifiable, Sendable {
    case none, daily, weekdays, weekly
    var id: String { rawValue }
    var label: String {
        switch self {
        case .none: "Never"
        case .daily: "Every day"
        case .weekdays: "Weekdays"
        case .weekly: "Every week"
        }
    }
}

enum PlanSource: String, Codable, Sendable {
    case smart, rules
}

struct PlanStep: Codable, Identifiable, Hashable, Sendable {
    var id: UUID
    var title: String
    var durationMinutes: Int
    var phase: StepPhase
    var kind: StepKind
    var startAt: Date?
    var isDone: Bool
    /// Which personal duration this step stands for, so a fix can be remembered.
    var prefKey: PrefKey?

    init(id: UUID = UUID(), title: String, durationMinutes: Int, phase: StepPhase, kind: StepKind,
         startAt: Date? = nil, isDone: Bool = false, prefKey: PrefKey? = nil) {
        self.id = id
        self.title = title
        self.durationMinutes = max(0, durationMinutes)
        self.phase = phase
        self.kind = kind
        self.startAt = startAt
        self.isDone = isDone
        self.prefKey = prefKey
    }

    enum CodingKeys: String, CodingKey {
        case id, title, durationMinutes, phase, kind, startAt, isDone, prefKey
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = (try? c.decodeIfPresent(UUID.self, forKey: .id)) ?? UUID()
        title = (try? c.decodeIfPresent(String.self, forKey: .title)) ?? ""
        durationMinutes = (try? c.decodeIfPresent(Int.self, forKey: .durationMinutes)) ?? 0
        phase = (try? c.decodeIfPresent(StepPhase.self, forKey: .phase)) ?? .before
        kind = (try? c.decodeIfPresent(StepKind.self, forKey: .kind)) ?? .action
        startAt = try? c.decodeIfPresent(Date.self, forKey: .startAt)
        isDone = (try? c.decodeIfPresent(Bool.self, forKey: .isDone)) ?? false
        prefKey = try? c.decodeIfPresent(PrefKey.self, forKey: .prefKey)
    }

    var endAt: Date? { startAt?.addingTimeInterval(TimeInterval(durationMinutes) * 60) }
    var isNightBefore: Bool { phase == .nightBefore }
}

struct PlanTask: Codable, Identifiable, Hashable, Sendable {
    var id: UUID
    var title: String
    var rawText: String
    var createdAt: Date
    var updatedAt: Date
    var isDone: Bool
    var completedAt: Date?
    /// The time the person asked for. `anchor` is where it actually lands after a "done by" squeeze.
    var anchorRequested: Date?
    var anchor: Date?
    var finishBy: Date?
    var deadline: Date?
    var location: String?
    var travelMinutes: Int?
    var isAway: Bool
    var needsGetReady: Bool
    var repeatRule: RepeatRule
    var summary: String
    var source: PlanSource
    /// A short note shown on the card ("Planned offline", "Moved 40 min earlier…").
    var note: String?
    var steps: [PlanStep]

    init(id: UUID = UUID(), title: String, rawText: String, createdAt: Date, isDone: Bool = false,
         anchor: Date? = nil, finishBy: Date? = nil, deadline: Date? = nil, location: String? = nil,
         travelMinutes: Int? = nil, isAway: Bool = false, needsGetReady: Bool = false,
         repeatRule: RepeatRule = .none, summary: String = "", source: PlanSource, note: String? = nil,
         steps: [PlanStep]) {
        self.id = id
        self.title = title
        self.rawText = rawText
        self.createdAt = createdAt
        self.updatedAt = createdAt
        self.isDone = isDone
        self.completedAt = nil
        self.anchorRequested = anchor
        self.anchor = anchor
        self.finishBy = finishBy
        self.deadline = deadline
        self.location = location
        self.travelMinutes = travelMinutes
        self.isAway = isAway
        self.needsGetReady = needsGetReady
        self.repeatRule = repeatRule
        self.summary = summary
        self.source = source
        self.note = note
        self.steps = steps
    }

    enum CodingKeys: String, CodingKey {
        case id, title, rawText, createdAt, updatedAt, isDone, completedAt, anchorRequested, anchor, finishBy
        case deadline, location, travelMinutes, isAway, needsGetReady, repeatRule, summary, source, note, steps
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = (try? c.decodeIfPresent(UUID.self, forKey: .id)) ?? UUID()
        title = (try? c.decodeIfPresent(String.self, forKey: .title)) ?? "Task"
        rawText = (try? c.decodeIfPresent(String.self, forKey: .rawText)) ?? title
        createdAt = (try? c.decodeIfPresent(Date.self, forKey: .createdAt)) ?? Date()
        updatedAt = (try? c.decodeIfPresent(Date.self, forKey: .updatedAt)) ?? createdAt
        isDone = (try? c.decodeIfPresent(Bool.self, forKey: .isDone)) ?? false
        completedAt = try? c.decodeIfPresent(Date.self, forKey: .completedAt)
        anchor = try? c.decodeIfPresent(Date.self, forKey: .anchor)
        anchorRequested = (try? c.decodeIfPresent(Date.self, forKey: .anchorRequested)) ?? anchor
        finishBy = try? c.decodeIfPresent(Date.self, forKey: .finishBy)
        deadline = try? c.decodeIfPresent(Date.self, forKey: .deadline)
        location = try? c.decodeIfPresent(String.self, forKey: .location)
        travelMinutes = try? c.decodeIfPresent(Int.self, forKey: .travelMinutes)
        isAway = (try? c.decodeIfPresent(Bool.self, forKey: .isAway)) ?? false
        needsGetReady = (try? c.decodeIfPresent(Bool.self, forKey: .needsGetReady)) ?? false
        repeatRule = (try? c.decodeIfPresent(RepeatRule.self, forKey: .repeatRule)) ?? .none
        summary = (try? c.decodeIfPresent(String.self, forKey: .summary)) ?? ""
        source = (try? c.decodeIfPresent(PlanSource.self, forKey: .source)) ?? .rules
        note = try? c.decodeIfPresent(String.self, forKey: .note)
        steps = (try? c.decodeIfPresent([PlanStep].self, forKey: .steps)) ?? []
    }
}

// MARK: - Derived facts the UI needs

struct KeyTimes: Equatable, Sendable {
    var wake: Date?
    var leave: Date?
    var start: Date?
    var doneBy: Date?
}

extension PlanTask {
    var isTimed: Bool { anchor != nil }
    var anchorStep: PlanStep? { steps.first { $0.phase == .anchor } }
    /// Steps on the day itself (not the night before), with times.
    var dayOfSteps: [PlanStep] { steps.filter { $0.startAt != nil && $0.phase != .nightBefore } }
    var firstStart: Date? { dayOfSteps.compactMap(\.startAt).min() }
    var endsAt: Date? { dayOfSteps.compactMap(\.endAt).max() }
    var doneCount: Int { steps.filter(\.isDone).count }
    var progress: Double { steps.isEmpty ? 0 : Double(doneCount) / Double(steps.count) }
    var category: TaskCategory { TaskCategory.classify(title, fallback: rawText) }

    var keyTimes: KeyTimes {
        KeyTimes(
            wake: steps.first { $0.kind == .wake && !$0.isNightBefore }?.startAt,
            leave: steps.first { $0.kind == .travel }?.startAt,
            start: firstStart,
            doneBy: finishBy
        )
    }

    func index(of stepID: UUID) -> Int? { steps.firstIndex { $0.id == stepID } }

    /// Recompute every clock time from the requested anchor, durations and "done by".
    mutating func relayout(calendar: Calendar) {
        guard let requested = anchorRequested ?? anchor else {
            for i in steps.indices { steps[i].startAt = nil }
            anchor = nil
            return
        }
        if !steps.contains(where: { $0.phase == .anchor }) {
            steps.append(PlanStep(title: title, durationMinutes: 60, phase: .anchor, kind: .anchor))
        }
        let result = PlanLayout.layout(steps, anchor: requested, finishBy: finishBy, calendar: calendar)
        steps = result.steps
        anchor = result.anchor
    }

    /// The next copy of a repeating task, one period later, with nothing ticked.
    func nextOccurrence(calendar: Calendar, now: Date) -> PlanTask? {
        guard repeatRule != .none, let requested = anchorRequested ?? anchor else { return nil }
        let days: Int
        switch repeatRule {
        case .none: return nil
        case .daily: days = 1
        case .weekly: days = 7
        case .weekdays:
            let weekday = calendar.component(.weekday, from: requested) // 1 = Sunday … 7 = Saturday
            days = weekday == 6 ? 3 : (weekday == 7 ? 2 : 1)
        }
        var copy = self
        copy.id = UUID()
        copy.createdAt = now
        copy.updatedAt = now
        copy.isDone = false
        copy.completedAt = nil
        copy.note = nil
        copy.anchorRequested = calendar.date(byAdding: .day, value: days, to: requested)
        copy.finishBy = finishBy.flatMap { calendar.date(byAdding: .day, value: days, to: $0) }
        copy.steps = steps.map { step in
            var s = step
            s.id = UUID()
            s.isDone = false
            return s
        }
        copy.relayout(calendar: calendar)
        return copy
    }
}
