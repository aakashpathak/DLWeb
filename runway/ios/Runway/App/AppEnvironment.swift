import Foundation

/// App-wide objects. One instance, created at launch.
@MainActor
final class AppEnvironment {
    static let shared = AppEnvironment()

    /// Launch with `-RunwayDemo YES` for screenshots: sample plans, a pinned clock, nothing saved.
    let isDemo: Bool
    let demoScreen: String?
    let store: TaskStore
    let router = Router()
    let queue = PlanQueue()
    let notifications = NotificationScheduler()

    private init() {
        let defaults = UserDefaults.standard
        isDemo = defaults.bool(forKey: "RunwayDemo")
        demoScreen = defaults.string(forKey: "RunwayScreen")
        if isDemo {
            AppClock.pinnedStart = DemoData.now
            store = TaskStore(fileURL: nil, seed: demoScreen == "empty" ? DemoData.emptySnapshot() : DemoData.snapshot())
        } else {
            store = TaskStore(fileURL: TaskStore.defaultFileURL)
        }
        store.onChange = { [weak self] in self?.storeChanged() }
    }

    func storeChanged() {
        guard !isDemo else { return }
        notifications.scheduleSoon(tasks: store.tasks, enabled: store.settings.notificationsEnabled)
    }

    func appBecameActive() {
        storeChanged()
    }

    func plan(_ text: String) {
        queue.submit(text, env: self)
    }

    var smartConfig: SmartPlannerConfig {
        SmartPlannerConfig(apiKey: Keychain.get(Keychain.apiKey) ?? "",
                           serverURL: store.settings.serverURL,
                           serverToken: Keychain.get(Keychain.serverToken) ?? "")
    }

    func engine() -> PlanningEngine {
        PlanningEngine(smart: isDemo ? SmartPlannerConfig() : smartConfig, prefs: store.prefs, calendar: store.calendar)
    }
}
