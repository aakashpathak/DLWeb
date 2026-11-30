import SwiftUI

/// "My shower takes longer than that." Change one step; the rest of the plan moves with it.
struct DurationSheet: View {
    let task: PlanTask
    let step: PlanStep

    @Environment(TaskStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var minutes: Int
    @State private var remember = false

    init(task: PlanTask, step: PlanStep) {
        self.task = task
        self.step = step
        _minutes = State(initialValue: max(step.durationMinutes, 0))
    }

    private let presets = [5, 10, 15, 20, 30, 45, 60]

    private var effect: String {
        let delta = minutes - step.durationMinutes
        guard delta != 0 else { return " " }
        let amount = Fmt.minutes(abs(delta))
        if step.phase == .after {
            return delta > 0 ? "Steps after this move \(amount) later." : "Steps after this move \(amount) earlier."
        }
        return delta > 0 ? "Everything before this starts \(amount) earlier." : "Everything before this starts \(amount) later."
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 22) {
                Text(step.title)
                    .font(.headline)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(.secondary)
                    .padding(.horizontal)

                HStack(spacing: 28) {
                    roundButton("minus", enabled: minutes > 0) { minutes = max(0, minutes - 5) }
                    VStack(spacing: 0) {
                        Text("\(minutes)")
                            .font(.system(size: 64, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .contentTransition(.numericText(value: Double(minutes)))
                        Text("minutes")
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(.secondary)
                    }
                    .frame(minWidth: 120)
                    roundButton("plus", enabled: minutes < 480) { minutes = min(480, minutes + 5) }
                }
                .animation(.snappy, value: minutes)
                .sensoryFeedback(.selection, trigger: minutes)

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(presets, id: \.self) { value in
                            Button("\(value)") { minutes = value }
                                .font(.subheadline.weight(.semibold))
                                .buttonStyle(.bordered)
                                .buttonBorderShape(.capsule)
                                .tint(value == minutes ? .accentColor : .secondary)
                        }
                    }
                    .padding(.horizontal, 20)
                }

                Text(effect)
                    .font(.footnote)
                    .foregroundStyle(.secondary)

                if let key = step.prefKey {
                    Toggle(isOn: $remember) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Always use this")
                                .font(.subheadline.weight(.semibold))
                            Text("For \(key.label.lowercased()) in future plans")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 12)
                    .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 16, style: .continuous))
                    .padding(.horizontal, 20)
                }
                Spacer(minLength: 0)
            }
            .padding(.top, 8)
            .frame(maxWidth: .infinity)
            .background(Color(.systemGroupedBackground))
            .navigationTitle("How Long?")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") {
                        store.setDuration(minutes, of: step.id, in: task.id, remember: remember)
                        dismiss()
                    }
                    .fontWeight(.semibold)
                }
            }
        }
        .presentationDetents([.medium])
        .presentationDragIndicator(.visible)
    }

    private func roundButton(_ symbol: String, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.title2.weight(.semibold))
                .frame(width: 56, height: 56)
                .background(Color(.tertiarySystemFill), in: Circle())
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .opacity(enabled ? 1 : 0.4)
        .buttonRepeatBehavior(.enabled)
        .accessibilityLabel(symbol == "plus" ? "Five minutes more" : "Five minutes less")
    }
}
