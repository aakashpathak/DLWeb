import SwiftUI

/// The one thing to do right now, with a live countdown. The most important view in the app.
struct UpNextCard: View {
    let item: UpNextItem
    let now: Date
    var onDone: () -> Void
    var onOpen: () -> Void

    private var start: Date { item.step.startAt ?? now }
    private var end: Date { item.step.endAt ?? now }

    private var headline: (symbol: String, text: String) {
        switch item.state {
        case .late: return ("exclamationmark.triangle.fill", "Late · leave now")
        case .inProgress: return (item.step.kind == .travel ? "car.fill" : "circle.dotted.circle", item.step.kind == .travel ? "On the way" : "Now")
        case .upcoming:
            switch item.step.kind {
            case .travel: return ("car.fill", "Leave at")
            case .wake: return ("alarm.fill", "Wake up at")
            default: return ("arrow.forward.circle.fill", "Up next")
            }
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 6) {
                Image(systemName: headline.symbol)
                Text(headline.text.uppercased())
                Spacer()
                Text(item.state == .inProgress ? "\(Fmt.time(start)) – \(Fmt.time(end))" : Fmt.time(start))
                    .monospacedDigit()
            }
            .font(.footnote.weight(.semibold))
            .foregroundStyle(.white.opacity(0.85))

            Text(item.step.title)
                .font(.title2.weight(.bold))
                .fixedSize(horizontal: false, vertical: true)

            Text(context)
                .font(.subheadline)
                .foregroundStyle(.white.opacity(0.85))

            if item.state == .inProgress { progress }

            HStack(alignment: .bottom) {
                countdown
                Spacer(minLength: 12)
                doneButton
            }

            if let next = item.next, let at = next.startAt {
                Text("Then: \(next.title) at \(Fmt.time(at))")
                    .font(.footnote)
                    .foregroundStyle(.white.opacity(0.85))
                    .lineLimit(2)
            }
        }
        .padding(20)
        .foregroundStyle(.white)
        .background { CardBackground(palette: Theme.palette(for: item)) }
        .clipShape(.rect(cornerRadius: 28, style: .continuous))
        .shadow(color: Theme.palette(for: item)[0].opacity(0.35), radius: 18, y: 8)
        .contentShape(.rect(cornerRadius: 28, style: .continuous))
        .onTapGesture(perform: onOpen)
        .accessibilityElement(children: .contain)
    }

    /// A solid white pill: readable on every gradient, in light and dark mode.
    private var doneButton: some View {
        Button(action: onDone) {
            Label("Done", systemImage: "checkmark")
                .font(.headline)
                .foregroundStyle(Color.black.opacity(0.85))
                .padding(.horizontal, 18)
                .padding(.vertical, 11)
                .background(.white, in: Capsule())
                .shadow(color: .black.opacity(0.15), radius: 8, y: 3)
        }
        .buttonStyle(PressableButtonStyle())
        .accessibilityLabel("Mark \(item.step.title) done")
    }

    private var context: String {
        var parts = ["for \(item.task.title)"]
        if let anchor = item.task.anchor {
            parts.append("\(Fmt.day(anchor, now: now)) \(Fmt.time(anchor))")
        }
        return parts.joined(separator: " · ")
    }

    @ViewBuilder
    private var progress: some View {
        if AppClock.isPinned {
            let total = max(end.timeIntervalSince(start), 1)
            ProgressView(value: min(max(now.timeIntervalSince(start) / total, 0), 1))
                .tint(.white)
        } else {
            ProgressView(timerInterval: start...max(end, start.addingTimeInterval(1)), countsDown: false,
                         label: { EmptyView() }, currentValueLabel: { EmptyView() })
                .tint(.white)
        }
    }

    @ViewBuilder
    private var countdown: some View {
        switch item.state {
        case .inProgress:
            bigClock(until: end, caption: "left")
        case .upcoming:
            if start.timeIntervalSince(now) < 3600 {
                bigClock(until: start, caption: item.step.kind == .travel ? "until you leave" : "until it starts")
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    Text(Fmt.until(start, from: now))
                        .font(.system(size: 30, weight: .bold, design: .rounded))
                    Text("Starts \(Fmt.day(start, now: now).lowercased()) at \(Fmt.time(start))")
                        .font(.subheadline.weight(.semibold))
                        .opacity(0.85)
                }
            }
        case .late:
            VStack(alignment: .leading, spacing: 0) {
                Text("Leave now")
                    .font(.system(size: 34, weight: .bold, design: .rounded))
                Text("You can still make it")
                    .font(.subheadline.weight(.semibold))
                    .opacity(0.85)
            }
        }
    }

    private func bigClock(until target: Date, caption: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Group {
                if AppClock.isPinned {
                    Text(Self.clockString(target.timeIntervalSince(now)))
                } else {
                    Text(timerInterval: now...max(target, now), countsDown: true)
                }
            }
            .font(.system(size: 46, weight: .bold, design: .rounded))
            .monospacedDigit()
            .contentTransition(.numericText(countsDown: true))
            Text(caption)
                .font(.subheadline.weight(.semibold))
                .opacity(0.85)
        }
    }

    static func clockString(_ seconds: TimeInterval) -> String {
        let s = max(0, Int(seconds.rounded()))
        return s >= 3600
            ? String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60)
            : String(format: "%d:%02d", s / 60, s % 60)
    }
}
