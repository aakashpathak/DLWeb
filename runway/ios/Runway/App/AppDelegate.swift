import UIKit
import UserNotifications

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        NotificationScheduler.registerCategories()
        return true
    }

    /// Show reminders even while Runway is open.
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                            withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])
    }

    /// "Done" on a notification ticks the step without opening the app; a tap opens the plan.
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                            withCompletionHandler completionHandler: @escaping () -> Void) {
        let info = response.notification.request.content.userInfo
        let taskID = (info["taskID"] as? String).flatMap(UUID.init(uuidString:))
        let stepID = (info["stepID"] as? String).flatMap(UUID.init(uuidString:))
        let tappedDone = response.actionIdentifier == NotificationIDs.done
        Task { @MainActor in
            let env = AppEnvironment.shared
            if let taskID {
                if tappedDone, let stepID {
                    env.store.setStep(stepID, of: taskID, done: true)
                    // The app may be suspended right after this, so don't wait for the debounced save.
                    env.store.saveNow()
                } else {
                    env.router.focus(taskID)
                }
            }
            completionHandler()
        }
    }
}
