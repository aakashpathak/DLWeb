import SwiftUI

/// A small colored capsule: "Wake 5:30 AM", "Leave 6:55 AM".
struct Chip: View {
    let text: String
    var symbol: String?
    var tint: Color = .accentColor

    var body: some View {
        HStack(spacing: 4) {
            if let symbol { Image(systemName: symbol).imageScale(.small) }
            Text(text).lineLimit(1)
        }
        .font(.caption.weight(.semibold))
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .foregroundStyle(tint)
        .background(tint.opacity(0.14), in: Capsule())
    }
}

/// Lays chips out in rows, wrapping when the line is full.
struct FlowLayout: Layout {
    var spacing: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let maxWidth = proposal.width ?? .infinity
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var width: CGFloat = 0
        for view in subviews {
            let size = view.sizeThatFits(.unspecified)
            if x > 0 && x + size.width > maxWidth {
                x = 0
                y += rowHeight + spacing
                rowHeight = 0
            }
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
            width = max(width, x - spacing)
        }
        return CGSize(width: min(width, maxWidth), height: y + rowHeight)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        // Wrap against the same width sizeThatFits used (the proposal), not the tight bounds,
        // so rounding can't push the last chip onto a new line.
        let maxX = bounds.minX + (proposal.width ?? bounds.width) + 0.5
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0
        for view in subviews {
            let size = view.sizeThatFits(.unspecified)
            if x > bounds.minX && x + size.width > maxX {
                x = bounds.minX
                y += rowHeight + spacing
                rowHeight = 0
            }
            view.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
    }
}

/// Shrinks a little while pressed, like system buttons.
struct PressableButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .opacity(configuration.isPressed ? 0.85 : 1)
            .animation(.snappy(duration: 0.2), value: configuration.isPressed)
    }
}

/// Fills up as steps get ticked off.
struct ProgressRing: View {
    var progress: Double
    var symbol: String
    var tint: Color
    var size: CGFloat = 42

    var body: some View {
        ZStack {
            Circle().stroke(tint.opacity(0.16), lineWidth: 4)
            Circle()
                .trim(from: 0, to: max(0.001, min(progress, 1)))
                .stroke(tint, style: StrokeStyle(lineWidth: 4, lineCap: .round))
                .rotationEffect(.degrees(-90))
            Image(systemName: progress >= 1 ? "checkmark" : symbol)
                .font(.system(size: size * 0.36, weight: .semibold))
                .foregroundStyle(tint)
        }
        .frame(width: size, height: size)
        .animation(.snappy, value: progress)
        .accessibilityHidden(true)
    }
}

/// A slowly drifting mesh gradient, like the Apple Invites cards. Still when Reduce Motion is on.
struct CardBackground: View {
    var palette: [Color]
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        // Still in demo mode too, so screenshots are steady.
        TimelineView(.animation(minimumInterval: 1.0 / 20.0, paused: reduceMotion || AppClock.isPinned)) { context in
            let t = Float(context.date.timeIntervalSinceReferenceDate)
            let drift: Float = reduceMotion ? 0 : 0.10 * sin(t * 0.5)
            let points: [SIMD2<Float>] = [
                SIMD2(0, 0), SIMD2(0.5, 0), SIMD2(1, 0),
                SIMD2(0, 0.5), SIMD2(0.5 + drift, 0.5 - drift), SIMD2(1, 0.5),
                SIMD2(0, 1), SIMD2(0.5, 1), SIMD2(1, 1),
            ]
            let c = palette.count >= 3 ? palette : [.indigo, .purple, .blue]
            let colors: [Color] = [c[0], c[0], c[1], c[1], c[1], c[2], c[2], c[1], c[0]]
            MeshGradient(width: 3, height: 3, points: points, colors: colors)
        }
    }
}

/// The capsule that slides in at the top after a plan lands.
struct BannerView: View {
    let banner: Banner

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: banner.symbol)
                .font(.headline)
                .foregroundStyle(Color.accentColor)
            VStack(alignment: .leading, spacing: 1) {
                Text(banner.title).font(.subheadline.weight(.semibold))
                if let subtitle = banner.subtitle {
                    Text(subtitle).font(.footnote).foregroundStyle(.secondary)
                }
            }
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
        .glassCapsule()
        .padding(.top, 6)
        .accessibilityElement(children: .combine)
    }
}
