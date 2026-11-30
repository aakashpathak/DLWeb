import SwiftUI

enum Theme {
    static func tint(for kind: StepKind) -> Color {
        switch kind {
        case .wake: .orange
        case .travel: .pink
        case .anchor, .setTime: .accentColor
        default: .secondary
        }
    }

    /// Gradient colors for the Up Next card. Warm means "move now".
    static func palette(for item: UpNextItem) -> [Color] {
        switch item.state {
        case .late:
            return [Color(red: 0.93, green: 0.27, blue: 0.27), Color(red: 0.97, green: 0.47, blue: 0.20), Color(red: 0.86, green: 0.20, blue: 0.45)]
        case .inProgress, .upcoming:
            if item.step.kind == .travel || item.step.kind == .wake {
                return [Color(red: 0.98, green: 0.55, blue: 0.20), Color(red: 0.93, green: 0.33, blue: 0.43), Color(red: 0.62, green: 0.28, blue: 0.78)]
            }
            return [Color(red: 0.23, green: 0.36, blue: 0.86), Color(red: 0.45, green: 0.31, blue: 0.86), Color(red: 0.13, green: 0.58, blue: 0.93)]
        }
    }
}

extension View {
    /// Liquid Glass on iOS 26, a soft material before that.
    @ViewBuilder
    func glassCapsule() -> some View {
        if #available(iOS 26.0, *) {
            self.glassEffect(.regular, in: .capsule)
        } else {
            self.background(.regularMaterial, in: Capsule())
                .shadow(color: .black.opacity(0.12), radius: 12, y: 4)
        }
    }

    /// A prominent action button: glass on iOS 26, filled before that.
    @ViewBuilder
    func prominentAction() -> some View {
        if #available(iOS 26.0, *) {
            self.buttonStyle(.glassProminent)
        } else {
            self.buttonStyle(.borderedProminent)
        }
    }

    /// A secondary action button: glass on iOS 26, bordered before that.
    @ViewBuilder
    func secondaryAction() -> some View {
        if #available(iOS 26.0, *) {
            self.buttonStyle(.glass)
        } else {
            self.buttonStyle(.bordered)
        }
    }
}
