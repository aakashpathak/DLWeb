import SwiftUI
import EventKit
import EventKitUI

/// Apple's own "New Event" sheet, filled in with the plan and alarms for waking up and leaving.
/// It runs outside the app, so Runway never needs access to your calendars.
struct CalendarEventSheet: UIViewControllerRepresentable {
    let task: PlanTask
    var onDone: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onDone: onDone) }

    func makeUIViewController(context: Context) -> EKEventEditViewController {
        let store = EKEventStore()
        let controller = EKEventEditViewController()
        controller.eventStore = store
        controller.editViewDelegate = context.coordinator

        let event = EKEvent(eventStore: store)
        let times = task.keyTimes
        event.title = times.leave.map { "Leave \(Fmt.time($0)) · \(task.title)" } ?? task.title
        let start = times.wake ?? times.start ?? task.anchor ?? Date()
        event.startDate = start
        event.endDate = task.endsAt ?? start.addingTimeInterval(3600)
        event.location = task.location
        event.notes = task.steps
            .compactMap { step in step.startAt.map { "\(Fmt.time($0))  \(step.title)" } }
            .joined(separator: "\n")
        var alarms: [EKAlarm] = []
        if let wake = times.wake { alarms.append(EKAlarm(absoluteDate: wake)) }
        if let leave = times.leave { alarms.append(EKAlarm(absoluteDate: leave)) }
        event.alarms = alarms
        controller.event = event
        return controller
    }

    func updateUIViewController(_ controller: EKEventEditViewController, context: Context) {}

    final class Coordinator: NSObject, EKEventEditViewDelegate {
        let onDone: () -> Void
        init(onDone: @escaping () -> Void) { self.onDone = onDone }

        func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
            onDone()
        }
    }
}
