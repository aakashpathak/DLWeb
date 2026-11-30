import SwiftUI

/// Change the facts (time, place, travel) and Runway re-plans around them.
struct EditTaskSheet: View {
    let task: PlanTask

    @Environment(TaskStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var edit: TaskEdit
    @State private var isSaving = false

    init(task: PlanTask) {
        self.task = task
        _edit = State(initialValue: TaskEdit(task: task))
    }

    private var hasTime: Binding<Bool> {
        Binding(
            get: { edit.anchor != nil },
            set: { on in
                withAnimation(.snappy) {
                    edit.anchor = on ? (task.anchorRequested ?? task.anchor ?? Self.nextHour()) : nil
                    if !on { edit.finishBy = nil }
                }
            }
        )
    }

    private var anchor: Binding<Date> {
        Binding(get: { edit.anchor ?? Self.nextHour() }, set: { edit.anchor = $0 })
    }

    private var hasFinish: Binding<Bool> {
        Binding(
            get: { edit.finishBy != nil },
            set: { on in
                withAnimation(.snappy) {
                    edit.finishBy = on ? (edit.anchor ?? Self.nextHour()).addingTimeInterval(3600) : nil
                }
            }
        )
    }

    private var finishBy: Binding<Date> {
        Binding(get: { edit.finishBy ?? (edit.anchor ?? Self.nextHour()).addingTimeInterval(3600) }, set: { edit.finishBy = $0 })
    }

    private var location: Binding<String> {
        Binding(get: { edit.location ?? "" }, set: { edit.location = $0 })
    }

    private var travel: Binding<Int> {
        Binding(get: { edit.travelMinutes ?? store.prefs[.defaultTravel] }, set: { edit.travelMinutes = $0 })
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("What is it?", text: $edit.title, axis: .vertical)
                        .font(.headline)
                }

                Section {
                    Toggle(isOn: hasTime) {
                        Label("Time", systemImage: "clock.fill")
                    }
                    if edit.anchor != nil {
                        DatePicker(edit.isAway ? "Be there at" : "Starts at", selection: anchor, displayedComponents: [.date, .hourAndMinute])
                        Toggle(isOn: hasFinish) {
                            Label("Finish by", systemImage: "flag.checkered")
                        }
                        if edit.finishBy != nil {
                            DatePicker("Done by", selection: finishBy, displayedComponents: [.hourAndMinute])
                        }
                    }
                } footer: {
                    Text(edit.anchor == nil
                         ? "Without a time, Runway keeps this as small steps you can start any time."
                         : "Runway plans backwards from this time.")
                }

                Section {
                    Toggle(isOn: $edit.isAway.animation(.snappy)) {
                        Label("I have to go somewhere", systemImage: "car.fill")
                    }
                    if edit.isAway {
                        TextField("Where", text: location)
                            .textContentType(.fullStreetAddress)
                        Stepper(value: travel, in: 0...240, step: 5) {
                            HStack {
                                Text("Travel")
                                Spacer()
                                Text(Fmt.minutes(travel.wrappedValue))
                                    .foregroundStyle(.secondary)
                                    .monospacedDigit()
                            }
                        }
                    }
                } footer: {
                    if edit.isAway {
                        Text("Runway adds \(store.prefs[.trafficPct])% for traffic and has you arrive \(Fmt.minutes(store.prefs[.arriveEarly])) early.")
                    }
                }

                Section {
                    Toggle(isOn: $edit.needsGetReady) {
                        Label("Get ready first", systemImage: "shower.fill")
                    }
                    Picker(selection: $edit.repeatRule) {
                        ForEach(RepeatRule.allCases) { rule in Text(rule.label).tag(rule) }
                    } label: {
                        Label("Repeat", systemImage: "repeat")
                    }
                } footer: {
                    Text("Getting ready adds waking up, a shower, and getting dressed before you leave.")
                }
            }
            .navigationTitle("Edit Plan")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .disabled(isSaving)
                }
                ToolbarItem(placement: .confirmationAction) {
                    if isSaving {
                        ProgressView()
                    } else {
                        Button("Save", action: save)
                            .fontWeight(.semibold)
                            .disabled(edit.title.trimmed.isEmpty)
                    }
                }
            }
            .disabled(isSaving)
        }
        .interactiveDismissDisabled(isSaving || edit != TaskEdit(task: task))
    }

    private func save() {
        guard edit != TaskEdit(task: task) else { return dismiss() }
        isSaving = true
        let engine = AppEnvironment.shared.engine()
        let original = task
        let edit = edit
        Task {
            let updated = await engine.apply(edit, to: original, now: AppClock.now)
            store.update(updated)
            isSaving = false
            dismiss()
        }
    }

    private static func nextHour() -> Date {
        let calendar = Calendar.current
        let now = AppClock.now
        let start = calendar.dateInterval(of: .hour, for: now)?.start ?? now
        return start.addingTimeInterval(3600)
    }
}
