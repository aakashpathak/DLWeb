import Foundation

/// The one step that matters right now, for the card at the top of the home screen.
struct UpNextItem: Equatable, Sendable {
    enum State: Equatable, Sendable { case upcoming, inProgress, late }
    var task: PlanTask
    var step: PlanStep
    var state: State
    var next: PlanStep?
}

struct TaskGroup: Identifiable, Equatable, Sendable {
    enum Kind: String, Sendable { case today, upcoming, someday, earlier, done }
    var kind: Kind
    var tasks: [PlanTask]
    var id: String { kind.rawValue }
    var title: String {
        switch kind {
        case .today: "Today"
        case .upcoming: "Coming up"
        case .someday: "No time yet"
        case .earlier: "Earlier"
        case .done: "Done"
        }
    }
}

enum Schedule {
    /// The earliest unfinished step that is happening now or next (within 18 hours).
    /// Steps whose time has passed are skipped (no guilt pile), except leaving,
    /// which stays up for 15 minutes past its window because being late matters.
    static func upNext(in tasks: [PlanTask], now: Date) -> UpNextItem? {
        var best: (task: PlanTask, step: PlanStep, start: Date)?
        for task in tasks where !task.isDone && task.isTimed {
            for step in task.steps where !step.isDone {
                guard let start = step.startAt, let end = step.endAt else { continue }
                let current = end > now || (step.kind == .travel && now < end.addingTimeInterval(15 * 60))
                guard current, start < now.addingTimeInterval(18 * 3600) else { continue }
                if best == nil || start < best!.start { best = (task, step, start) }
            }
        }
        guard let best else { return nil }
        let state: UpNextItem.State
        if best.start > now {
            state = .upcoming
        } else if let end = best.step.endAt, now < end {
            state = .inProgress
        } else {
            state = .late
        }
        let after = best.task.steps.drop(while: { $0.id != best.step.id }).dropFirst()
        let next = after.first { !$0.isDone && $0.startAt != nil }
        return UpNextItem(task: best.task, step: best.step, state: state, next: next)
    }

    static func groups(_ tasks: [PlanTask], now: Date, calendar: Calendar) -> [TaskGroup] {
        let tomorrow = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: now)) ?? now
        var today: [PlanTask] = []
        var upcoming: [PlanTask] = []
        var someday: [PlanTask] = []
        var earlier: [PlanTask] = []
        var done: [PlanTask] = []
        for task in tasks {
            if task.isDone { done.append(task); continue }
            guard let anchor = task.anchor else { someday.append(task); continue }
            if (task.endsAt ?? anchor) < now {
                earlier.append(task)
            } else if (task.firstStart ?? anchor) < tomorrow {
                today.append(task)
            } else {
                upcoming.append(task)
            }
        }
        let byStart: (PlanTask, PlanTask) -> Bool = { ($0.firstStart ?? $0.anchor ?? .distantFuture) < ($1.firstStart ?? $1.anchor ?? .distantFuture) }
        today.sort(by: byStart)
        upcoming.sort(by: byStart)
        earlier.sort(by: byStart)
        someday.sort { a, b in
            switch (a.deadline, b.deadline) {
            case let (x?, y?): return x < y
            case (_?, nil): return true
            case (nil, _?): return false
            default: return a.createdAt > b.createdAt
            }
        }
        done.sort { ($0.completedAt ?? $0.updatedAt) > ($1.completedAt ?? $1.updatedAt) }
        return [
            TaskGroup(kind: .today, tasks: today),
            TaskGroup(kind: .upcoming, tasks: upcoming),
            TaskGroup(kind: .someday, tasks: someday),
            TaskGroup(kind: .earlier, tasks: earlier),
            TaskGroup(kind: .done, tasks: Array(done.prefix(20))),
        ].filter { !$0.tasks.isEmpty }
    }

    /// Active plans whose time spans collide. The "you can't do both" check.
    static func overlaps(in tasks: [PlanTask]) -> [UUID: [PlanTask]] {
        let spans: [(task: PlanTask, start: Date, end: Date)] = tasks.compactMap { task in
            guard !task.isDone, let start = task.firstStart, let end = task.endsAt else { return nil }
            return (task, start, end)
        }
        var result: [UUID: [PlanTask]] = [:]
        for i in spans.indices {
            for j in spans.indices where j > i {
                let a = spans[i], b = spans[j]
                if a.start < b.end && b.start < a.end {
                    result[a.task.id, default: []].append(b.task)
                    result[b.task.id, default: []].append(a.task)
                }
            }
        }
        return result
    }
}
