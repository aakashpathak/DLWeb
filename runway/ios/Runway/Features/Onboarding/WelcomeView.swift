import SwiftUI

/// First launch. Three lines on what Runway does, then out of the way.
struct WelcomeView: View {
    @Environment(TaskStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    private struct Feature: Identifiable {
        let symbol: String
        let tint: Color
        let title: String
        let text: String
        var id: String { title }
    }

    private let features = [
        Feature(symbol: "mic.fill", tint: .pink, title: "Just say it",
                text: "“Dentist at 8 tomorrow.” That’s all Runway needs to know."),
        Feature(symbol: "arrow.uturn.backward.circle.fill", tint: .indigo, title: "Planned backwards",
                text: "Waking up, the shower, finding your keys, and the drive are all counted, so you get there on time."),
        Feature(symbol: "bell.badge.fill", tint: .orange, title: "A nudge at every step",
                text: "Runway tells you what to do next, right when it’s time. Tick it off from the notification."),
    ]

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 36) {
                    VStack(alignment: .leading, spacing: 14) {
                        AppIconBadge()
                        Text("Welcome to\nRunway")
                            .font(.system(.largeTitle, design: .default).weight(.bold))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.top, 48)

                    VStack(alignment: .leading, spacing: 28) {
                        ForEach(features) { feature in
                            HStack(alignment: .top, spacing: 18) {
                                Image(systemName: feature.symbol)
                                    .font(.system(size: 28, weight: .semibold))
                                    .foregroundStyle(feature.tint)
                                    .frame(width: 40)
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(feature.title)
                                        .font(.headline)
                                    Text(feature.text)
                                        .font(.subheadline)
                                        .foregroundStyle(.secondary)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                            }
                            .accessibilityElement(children: .combine)
                        }
                    }
                }
                .padding(.horizontal, 32)
                .frame(maxWidth: 540, alignment: .leading)
                .frame(maxWidth: .infinity)
            }
            .scrollBounceBehavior(.basedOnSize)

            VStack(spacing: 12) {
                Text("Runway plans on your iPhone. Plans and reminders never leave it unless you turn on smart planning.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                Button {
                    finish()
                } label: {
                    Text("Continue")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 34)
                }
                .prominentAction()
                .controlSize(.large)
            }
            .padding(.horizontal, 32)
            .padding(.bottom, 20)
            .padding(.top, 8)
            .frame(maxWidth: 540)
        }
        .interactiveDismissDisabled()
    }

    private func finish() {
        store.settings.hasSeenWelcome = true
        let env = AppEnvironment.shared
        Task {
            if !env.isDemo, store.settings.notificationsEnabled {
                _ = await env.notifications.requestAuthorization()
            }
        }
        dismiss()
    }
}

/// The app icon, drawn in code so it matches at any size.
struct AppIconBadge: View {
    var size: CGFloat = 72

    var body: some View {
        Image("Logo")
            .resizable()
            .interpolation(.high)
            .frame(width: size, height: size)
            .clipShape(.rect(cornerRadius: size * 0.225, style: .continuous))
            .shadow(color: .black.opacity(0.15), radius: 10, y: 4)
            .accessibilityHidden(true)
    }
}
