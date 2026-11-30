import SwiftUI

/// One plan on the home screen. Tap it to open the step-by-step timeline underneath.
struct TaskCard: View {
    let task: PlanTask
    let now: Date
    let overlaps: [PlanTask]
    let isExpanded: Bool
    var onExpand: () -> Void
    var onToggleStep: (PlanStep) -> Void
    var onDuration: (PlanStep) -> Void
    var onEdit: () -> Void
    var onCalendar: () -> Void
    var onComplete: () -> Void
    var onDelete: () -> Void

    @State var confirmDelete = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button(action: onExpand) { header }
                .buttonStyle(.plain)
                .accessibilityHint(isExpanded ? "Hides the steps" : "Shows the steps")

            if isExpanded {
                Divider().padding(.horizontal, 16)
                StepTimeline(task: task, now: now, onToggle: onToggleStep, onDuration: onDuration, onSetTime: onEdit)
                    .padding(.horizontal, 16)
                    .padding(.top, 16)
                    .padding(.bottom, 8)
                actions
            }
        }
        .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 22, style: .continuous))
        .contextMenu { menuItems }
        .confirmationDialog("Delete “\(task.title)”?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete", role: .destructive, action: onDelete)
        }
        .sensoryFeedback(.success, trigger: task.isDone) { _, done in done }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: 14) {
            ProgressRing(progress: task.progress, symbol: task.category.symbol, tint: ringTint)
            VStack(alignment: .leading, spacing: 4) {
                Text(task.title)
                    .font(.headline)
                    .foregroundStyle(task.isDone ? .secondary : .primary)
                    .strikethrough(task.isDone)
                    .multilineTextAlignment(.leading)
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                if !chips.isEmpty {
                    FlowLayout(spacing: 6) {
                        ForEach(chips) { chip in Chip(text: chip.text, symbol: chip.symbol, tint: chip.tint) }
                    }
                    .padding(.top, 4)
                }
                if let note = task.note, !task.isDone {
                    Label(note, systemImage: "info.circle")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .padding(.top, 2)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.down")
                .font(.footnote.weight(.semibold))
                .foregroundStyle(.tertiary)
                .rotationEffect(.degrees(isExpanded ? 180 : 0))
                .padding(.top, 4)
        }
        .padding(16)
        .contentShape(.rect)
    }

    private var ringTint: Color {
        if task.isDone { return .green }
        if !overlaps.isEmpty { return .red }
        return task.isTimed ? .accentColor : .indigo
    }

    private var subtitle: String {
        if let anchor = task.anchor {
            var parts = [Fmt.dayAndTime(anchor, now: now)]
            if let place = task.location { parts.append(place) }
            return parts.joined(separator: " · ")
        }
        let open = task.steps.filter { !$0.isDone && $0.kind != .setTime }
        let minutes = open.reduce(0) { $0 + $1.durationMinutes }
        var text = open.isEmpty ? "Ready for a time" : "\(open.count) small steps · about \(Fmt.minutes(max(minutes, 1)))"
        if let deadline = task.deadline { text += " · by \(Fmt.day(deadline, now: now))" }
        return text
    }

    private struct ChipModel: Identifiable {
        let id: String
        let text: String
        let symbol: String
        let tint: Color
    }

    private var chips: [ChipModel] {
        guard !task.isDone else { return [] }
        var list: [ChipModel] = []
        let times = task.keyTimes
        if let wake = times.wake {
            list.append(ChipModel(id: "wake", text: "Wake \(Fmt.time(wake))", symbol: "alarm.fill", tint: .orange))
        } else if task.isTimed, let start = times.start, times.leave == nil || start < times.leave! {
            list.append(ChipModel(id: "start", text: "Start \(Fmt.time(start))", symbol: "play.fill", tint: .accentColor))
        }
        if let leave = times.leave {
            list.append(ChipModel(id: "leave", text: "Leave \(Fmt.time(leave))", symbol: "car.fill", tint: .pink))
        }
        if let doneBy = times.doneBy {
            list.append(ChipModel(id: "doneby", text: "Done by \(Fmt.time(doneBy))", symbol: "flag.checkered", tint: .green))
        }
        if task.repeatRule != .none {
            list.append(ChipModel(id: "repeat", text: task.repeatRule.label, symbol: "repeat", tint: .indigo))
        }
        if let other = overlaps.first {
            list.append(ChipModel(id: "overlap", text: "Overlaps \(other.title)", symbol: "exclamationmark.triangle.fill", tint: .red))
        }
        return list
    }

    private var actions: some View {
        HStack(spacing: 8) {
            Button(task.isTimed ? "Edit" : "Set time", systemImage: task.isTimed ? "slider.horizontal.3" : "calendar.badge.clock", action: onEdit)
            if task.isTimed {
                Button("Calendar", systemImage: "calendar.badge.plus", action: onCalendar)
            }
            Button(task.isDone ? "Reopen" : "Done", systemImage: task.isDone ? "arrow.uturn.backward" : "checkmark", action: onComplete)
            Spacer(minLength: 0)
            Button(role: .destructive) { confirmDelete = true } label: {
                Image(systemName: "trash")
            }
            .accessibilityLabel("Delete")
        }
        .font(.subheadline.weight(.semibold))
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
        .controlSize(.small)
        .padding(.horizontal, 16)
        .padding(.bottom, 16)
        .padding(.top, 4)
    }

    @ViewBuilder
    private var menuItems: some View {
        Button(task.isTimed ? "Edit" : "Set a time", systemImage: "slider.horizontal.3", action: onEdit)
        if task.isTimed {
            Button("Add to Calendar", systemImage: "calendar.badge.plus", action: onCalendar)
        }
        Button(task.isDone ? "Reopen" : "Mark all done", systemImage: "checkmark.circle", action: onComplete)
        Divider()
        Button("Delete", systemImage: "trash", role: .destructive) { confirmDelete = true }
    }
}
