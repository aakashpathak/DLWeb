import SwiftUI

/// The two ways in, always at the bottom: type, or just say it.
struct CaptureBar: View {
    var onType: () -> Void
    var onSpeak: () -> Void

    var body: some View {
        Group {
            if #available(iOS 26.0, *) {
                GlassEffectContainer(spacing: 14) {
                    HStack(spacing: 14) {
                        Button(action: onType) {
                            Image(systemName: "keyboard")
                                .font(.title3.weight(.semibold))
                                .frame(width: 28, height: 28)
                        }
                        .buttonStyle(.glass)
                        .buttonBorderShape(.circle)
                        .controlSize(.extraLarge)
                        .accessibilityLabel("Type a task")

                        Button(action: onSpeak) {
                            Label("Say it", systemImage: "mic.fill")
                                .font(.title3.weight(.semibold))
                                .padding(.horizontal, 14)
                        }
                        .buttonStyle(.glassProminent)
                        .buttonBorderShape(.capsule)
                        .controlSize(.extraLarge)
                        .accessibilityLabel("Say a task")
                    }
                }
            } else {
                HStack(spacing: 14) {
                    Button(action: onType) {
                        Image(systemName: "keyboard")
                            .font(.title3.weight(.semibold))
                            .frame(width: 28, height: 28)
                    }
                    .buttonStyle(.bordered)
                    .buttonBorderShape(.circle)
                    .controlSize(.extraLarge)
                    .accessibilityLabel("Type a task")

                    Button(action: onSpeak) {
                        Label("Say it", systemImage: "mic.fill")
                            .font(.title3.weight(.semibold))
                            .padding(.horizontal, 14)
                    }
                    .buttonStyle(.borderedProminent)
                    .buttonBorderShape(.capsule)
                    .controlSize(.extraLarge)
                    .accessibilityLabel("Say a task")
                }
                .padding(10)
                .background(.regularMaterial, in: Capsule())
                .shadow(color: .black.opacity(0.15), radius: 16, y: 6)
            }
        }
        .padding(.bottom, 8)
        .frame(maxWidth: .infinity)
    }
}
