import Foundation
import Observation

/// Plans being worked out right now. The sheet closes at once and the home screen
/// shows a placeholder card, so you can add the next thing while this one plans.
@MainActor
@Observable
final class PlanQueue {
    struct Pending: Identifiable, Equatable {
        let id = UUID()
        var text: String
        var startedAt = Date()
    }

    private(set) var pending: [Pending] = []

    func submit(_ text: String, env: AppEnvironment) {
        let text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        let item = Pending(text: text)
        pending.append(item)
        let engine = env.engine()
        let now = AppClock.now
        Task { [weak self] in
            let result = await engine.plan(text: text, now: now)
            var task = result.task
            if let question = result.question, task.note == nil { task.note = question }
            env.store.add(task)
            self?.pending.removeAll { $0.id == item.id }
            env.router.didPlan(task)
        }
    }
}
