import SwiftUI
import Observation

struct CaptureRequest: Equatable {
    var listen = false
    var text = ""
    var autoPlan = false
}

enum ActiveSheet: Identifiable, Equatable {
    case capture(CaptureRequest)
    case settings
    case edit(UUID)
    case duration(task: UUID, step: UUID)
    case calendar(UUID)
    case welcome

    var id: String {
        switch self {
        case .capture: "capture"
        case .settings: "settings"
        case .edit(let id): "edit-\(id)"
        case .duration(let task, let step): "duration-\(task)-\(step)"
        case .calendar(let id): "calendar-\(id)"
        case .welcome: "welcome"
        }
    }
}

struct Banner: Equatable, Identifiable {
    let id = UUID()
    var symbol: String
    var title: String
    var subtitle: String?
}

/// Which sheet is up, which plans are open, and the little banner at the top.
@MainActor
@Observable
final class Router {
    var sheet: ActiveSheet?
    var expanded: Set<UUID> = []
    var banner: Banner?
    var scrollTarget: UUID?
    @ObservationIgnored private var bannerTask: Task<Void, Never>?

    func toggle(_ id: UUID) {
        if expanded.contains(id) { expanded.remove(id) } else { expanded.insert(id) }
    }

    func focus(_ id: UUID) {
        expanded.insert(id)
        scrollTarget = id
    }

    func show(_ banner: Banner) {
        self.banner = banner
        bannerTask?.cancel()
        bannerTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 3_500_000_000)
            guard !Task.isCancelled else { return }
            self?.banner = nil
        }
    }

    /// After a new plan lands: open it, scroll to it, and say the one time that matters.
    func didPlan(_ task: PlanTask) {
        focus(task.id)
        let times = task.keyTimes
        if let leave = times.leave {
            show(Banner(symbol: "car.fill", title: "Leave by \(Fmt.time(leave))",
                        subtitle: times.wake.map { "Wake up at \(Fmt.time($0))" } ?? task.title))
        } else if let start = times.start {
            show(Banner(symbol: "play.fill", title: "Start at \(Fmt.time(start))", subtitle: task.title))
        } else {
            show(Banner(symbol: "list.bullet", title: "\(task.steps.count) small steps", subtitle: "Just do the first one."))
        }
    }
}
