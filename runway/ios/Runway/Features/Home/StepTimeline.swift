import SwiftUI

/// The plan, top to bottom, with times on the left and a line connecting the steps.
struct StepTimeline: View {
    let task: PlanTask
    let now: Date
    var onToggle: (PlanStep) -> Void
    var onDuration: (PlanStep) -> Void
    var onSetTime: () -> Void

    @ScaledMetric(relativeTo: .subheadline) var timeWidth: CGFloat = 68

    private struct Row: Identifiable {
        let step: PlanStep
        let header: String?
        var id: UUID { step.id }
    }

    private var rows: [Row] {
        var result: [Row] = []
        var lastDay: String?
        for step in task.steps {
            var header: String?
            if let start = step.startAt {
                var day = Fmt.day(start, now: now)
                if step.isNightBefore {
                    switch day {
                    case "Today": day = "Tonight"
                    case "Yesterday": day = "Last night"
                    default: day += " night"
                    }
                }
                if day != lastDay && (lastDay != nil || task.steps.contains(where: \.isNightBefore)) { header = day }
                lastDay = day
            }
            result.append(Row(step: step, header: header))
        }
        return result
    }

    private var wakeTime: Date? { task.keyTimes.wake }

    var body: some View {
        let rows = self.rows
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
                if let header = row.header {
                    Text(header.uppercased())
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .padding(.leading, timeWidth + 46)
                        .padding(.top, index == 0 ? 0 : 6)
                        .padding(.bottom, 8)
                }
                StepRow(step: row.step,
                        isFirst: index == 0,
                        isLast: index == rows.count - 1,
                        now: now,
                        timeWidth: timeWidth,
                        note: note(for: row.step),
                        onToggle: { onToggle(row.step) },
                        onDuration: { onDuration(row.step) },
                        onSetTime: onSetTime)
            }
            if task.isTimed, let first = task.firstStart, let anchor = task.anchor, anchor > first {
                Label("\(Fmt.minutes(Int(anchor.timeIntervalSince(first) / 60))) of runway before it starts", systemImage: "airplane.departure")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .padding(.top, 14)
            }
        }
    }

    private func note(for step: PlanStep) -> String? {
        if step.isNightBefore, let wake = wakeTime { return "Alarm for \(Fmt.time(wake))" }
        return nil
    }
}

struct StepRow: View {
    let step: PlanStep
    let isFirst: Bool
    let isLast: Bool
    let now: Date
    let timeWidth: CGFloat
    var note: String?
    var onToggle: () -> Void
    var onDuration: () -> Void
    var onSetTime: () -> Void

    private var isNow: Bool {
        guard !step.isDone, let start = step.startAt, let end = step.endAt else { return false }
        return start <= now && now < end
    }

    private var isPast: Bool { step.endAt.map { $0 <= now } ?? false }

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Text(step.startAt.map { Fmt.time($0) } ?? "")
                .font(step.kind == .anchor ? .subheadline.weight(.semibold) : .subheadline)
                .monospacedDigit()
                .foregroundStyle(timeColor)
                .frame(width: timeWidth, alignment: .trailing)
                .padding(.top, 2)

            node

            VStack(alignment: .leading, spacing: 6) {
                Text(step.title)
                    .font(step.kind == .anchor ? .body.weight(.semibold) : .body)
                    .foregroundStyle(step.isDone ? .secondary : .primary)
                    .strikethrough(step.isDone)
                    .fixedSize(horizontal: false, vertical: true)
                HStack(spacing: 8) {
                    durationChip
                    if isNow {
                        Text("Now")
                            .font(.caption.weight(.bold))
                            .padding(.horizontal, 7)
                            .padding(.vertical, 3)
                            .foregroundStyle(.white)
                            .background(Color.accentColor, in: Capsule())
                    }
                    if let note {
                        Text(note).font(.footnote).foregroundStyle(.secondary)
                    }
                }
                if step.kind == .setTime {
                    Button("Pick a time", systemImage: "calendar.badge.clock", action: onSetTime)
                        .font(.subheadline.weight(.semibold))
                        .buttonStyle(.borderedProminent)
                        .controlSize(.small)
                        .padding(.top, 2)
                }
            }
            .padding(.bottom, isLast ? 0 : 16)
            Spacer(minLength: 0)
        }
        .fixedSize(horizontal: false, vertical: true)
        .background {
            if isNow {
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(Color.accentColor.opacity(0.08))
                    .padding(.horizontal, -8)
                    .padding(.vertical, -4)
            }
        }
        .sensoryFeedback(.selection, trigger: step.isDone)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(step.isDone ? .isSelected : [])
        .accessibilityAction(named: step.isDone ? "Mark not done" : "Mark done", onToggle)
    }

    private var timeColor: Color {
        if step.kind == .anchor { return .accentColor }
        if step.kind == .wake || step.kind == .travel { return Theme.tint(for: step.kind) }
        return isPast || step.isDone ? Color.secondary : Color.primary
    }

    private var node: some View {
        Button(action: onToggle) {
            Image(systemName: step.isDone ? "checkmark.circle.fill" : (step.kind == .anchor ? "flag.circle.fill" : "circle"))
                .font(.title3)
                .symbolRenderingMode(.hierarchical)
                .foregroundStyle(step.isDone ? Color.green : (isNow || step.kind == .anchor ? Color.accentColor : Color.secondary))
                .background { Circle().fill(Color(.secondarySystemGroupedBackground)).padding(2) }
                .contentTransition(.symbolEffect(.replace))
        }
        .buttonStyle(.borderless)
        .frame(width: 26)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(alignment: .top) {
            if !(isFirst && isLast) {
                Rectangle()
                    .fill(Color.secondary.opacity(0.22))
                    .frame(width: 2)
                    .frame(height: isLast ? 12 : nil)
                    .frame(maxHeight: isLast ? nil : .infinity, alignment: .top)
                    .padding(.top, isFirst ? 12 : 0)
            }
        }
        .accessibilityHidden(true)
    }

    @ViewBuilder
    private var durationChip: some View {
        let label = HStack(spacing: 3) {
            Text(Fmt.minutes(step.durationMinutes))
            if step.startAt != nil { Image(systemName: "pencil").imageScale(.small) }
        }
        .font(.footnote.weight(.medium))
        .foregroundStyle(.secondary)
        .padding(.horizontal, 8)
        .padding(.vertical, 3)
        .background(Color.secondary.opacity(0.10), in: Capsule())

        if step.startAt != nil {
            Button(action: onDuration) { label }
                .buttonStyle(.borderless)
                .accessibilityLabel("\(Fmt.minutes(step.durationMinutes)). Change how long this takes")
        } else {
            label
        }
    }
}
