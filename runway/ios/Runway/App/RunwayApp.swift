import SwiftUI

@main
struct RunwayApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase
    private let env = AppEnvironment.shared

    var body: some Scene {
        WindowGroup {
            HomeView()
                .environment(env.store)
                .environment(env.router)
                .environment(env.queue)
        }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .active: env.appBecameActive()
            case .background: env.store.saveNow()
            default: break
            }
        }
    }
}
