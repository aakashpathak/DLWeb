import Foundation
import UserNotifications

enum NotificationIDs {
    static let category = "RUNWAY_STEP"
    static let done = "RUNWAY_DONE"
}

/// Schedules a real iPhone notification for every upcoming step (wake up, leave now…),
/// so the nudges arrive even when Runway is closed. iOS allows 64; we use up to 60.
@MainActor
final class NotificationScheduler {
    private var pending: Task<Void, Never>?

    nonisolated static func registerCategories() {
        let done = UNNotificationAction(identifier: NotificationIDs.done, title: "Done", options: [])
        let category = UNNotificationCategory(identifier: NotificationIDs.category, actions: [done],
                                              intentIdentifiers: [], options: [])
        UNUserNotificationCenter.current().setNotificationCategories([category])
    }

    func requestAuthorization() async -> Bool {
        do {
            return try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
        } catch {
            return false
        }
    }

    func status() async -> UNAuthorizationStatus {
        await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
    }

    /// Coalesces bursts of changes (ticking several steps) into one reschedule.
    func scheduleSoon(tasks: [PlanTask], enabled: Bool) {
        pending?.cancel()
        pending = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 800_000_000)
            guard !Task.isCancelled else { return }
            await self?.reschedule(tasks: tasks, enabled: enabled)
        }
    }

    func reschedule(tasks: [PlanTask], enabled: Bool) async {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        guard enabled else { return }
        let settings = await center.notificationSettings()
        switch settings.authorizationStatus {
        case .authorized, .provisional, .ephemeral: break
        default: return
        }
        let now = AppClock.now
        let horizon = now.addingTimeInterval(7 * 24 * 3600)
        var upcoming: [(at: Date, task: PlanTask, step: PlanStep)] = []
        for task in tasks where !task.isDone {
            for step in task.steps where !step.isDone {
                guard let at = step.startAt, at > now, at < horizon else { continue }
                upcoming.append((at, task, step))
            }
        }
        upcoming.sort { $0.at < $1.at }
        for item in upcoming.prefix(60) {
            let request = UNNotificationRequest(identifier: "runway.\(item.step.id.uuidString)",
                                                content: content(for: item.step, in: item.task),
                                                trigger: trigger(at: item.at))
            try? await center.add(request)
        }
    }

    private func content(for step: PlanStep, in task: PlanTask) -> UNMutableNotificationContent {
        let content = UNMutableNotificationContent()
        let when = task.anchor.map { " at \(Fmt.time($0))" } ?? ""
        switch step.kind {
        case .wake:
            content.title = "Wake up"
            content.body = "\(task.title)\(when). Your plan is ready."
        case .travel:
            content.title = "Leave now"
            content.body = "\(step.title) · \(task.title)\(when)"
        case .anchor:
            content.title = task.title
            content.body = "It’s time."
        default:
            content.title = step.title
            content.body = step.isNightBefore
                ? "Tonight, for \(task.title)\(when)"
                : "\(Fmt.minutes(step.durationMinutes)) · \(task.title)\(when)"
        }
        content.sound = .default
        content.categoryIdentifier = NotificationIDs.category
        content.threadIdentifier = task.id.uuidString
        content.userInfo = ["taskID": task.id.uuidString, "stepID": step.id.uuidString]
        content.interruptionLevel = [.wake, .travel, .anchor].contains(step.kind) ? .timeSensitive : .active
        return content
    }

    private func trigger(at date: Date) -> UNCalendarNotificationTrigger {
        let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
        return UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
    }
}
