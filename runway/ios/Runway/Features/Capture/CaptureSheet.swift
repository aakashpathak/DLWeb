import SwiftUI

/// Type it or say it. One sentence is enough; Runway plans the rest.
struct CaptureSheet: View {
    let request: CaptureRequest
    var onPlan: (String) -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var text: String
    @State private var speech = SpeechRecognizer()
    @State private var prefix = ""
    @State private var countdown: Task<Void, Never>?
    @State private var countdownProgress: Double = 0
    @FocusState private var focused: Bool

    private let isDemo = AppEnvironment.shared.isDemo

    init(request: CaptureRequest, onPlan: @escaping (String) -> Void) {
        self.request = request
        self.onPlan = onPlan
        _text = State(initialValue: request.text)
    }

    private var trimmed: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var isCountingDown: Bool { countdown != nil }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 0) {
                if speech.isListening { listening } else { editor }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 20)
            .padding(.top, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .safeAreaInset(edge: .bottom, spacing: 0) { controls }
            .navigationTitle(speech.isListening ? "Listening" : "New Plan")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { close() }
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .task { await begin() }
        .onDisappear {
            countdown?.cancel()
            speech.stop()
        }
        .sensoryFeedback(.start, trigger: speech.isListening) { _, listening in listening }
    }

    // MARK: Editor

    private var editor: some View {
        VStack(alignment: .leading, spacing: 14) {
            TextField("Dentist at 8 tomorrow, 20 min away", text: $text, axis: .vertical)
                .font(.title3.weight(.medium))
                .lineLimit(2...8)
                .focused($focused)
                .submitLabel(.go)
                .onChange(of: text) { _, value in
                    // Return key on a multi-line field: plan it instead of adding a line.
                    if value.contains("\n") {
                        text = value.replacingOccurrences(of: "\n", with: " ")
                        submit()
                    }
                }
                .onChange(of: focused) { _, isFocused in
                    // Tapping in to fix a word stops the automatic plan.
                    if isFocused { cancelCountdown() }
                }

            if let problem = speech.problem {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Image(systemName: "mic.slash.fill").foregroundStyle(.orange)
                    VStack(alignment: .leading, spacing: 6) {
                        Text(problem)
                        if problem.contains("Settings") {
                            Button("Open Settings") {
                                if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
                            }
                            .font(.subheadline.weight(.semibold))
                        }
                    }
                }
                .font(.subheadline)
                .foregroundStyle(.secondary)
            } else if trimmed.isEmpty {
                Text("Say when and where. Runway adds wake-up, getting ready, and travel, then works backwards.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    // MARK: Listening

    private var listening: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(speech.transcript.isEmpty ? "Go ahead, I’m listening…" : speech.transcript)
                .font(.title2.weight(.semibold))
                .foregroundStyle(speech.transcript.isEmpty ? .secondary : .primary)
                .fixedSize(horizontal: false, vertical: true)
                .contentTransition(.opacity)
                .animation(.easeOut(duration: 0.15), value: speech.transcript)
            Text("Pause when you’re done.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
    }

    // MARK: Controls

    private var controls: some View {
        HStack(spacing: 16) {
            MicButton(isListening: speech.isListening, level: speech.level) {
                if speech.isListening { speech.finish() } else { Task { await listen() } }
            }
            if !speech.isListening {
                Spacer(minLength: 0)
                planButton
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 20)
        .padding(.top, 8)
        .padding(.bottom, 12)
        .animation(.snappy, value: speech.isListening)
    }

    private var planButton: some View {
        Button(action: submit) {
            HStack(spacing: 8) {
                if isCountingDown {
                    ZStack {
                        Circle().stroke(.white.opacity(0.35), lineWidth: 2.5)
                        Circle().trim(from: 0, to: countdownProgress)
                            .stroke(.white, style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
                            .rotationEffect(.degrees(-90))
                    }
                    .frame(width: 16, height: 16)
                } else {
                    Image(systemName: "arrow.up")
                        .fontWeight(.bold)
                }
                Text("Plan It")
            }
            .font(.headline)
            .padding(.horizontal, 10)
            .frame(minHeight: 34)
        }
        .prominentAction()
        .controlSize(.large)
        .disabled(trimmed.isEmpty)
        .keyboardShortcut(.return, modifiers: .command)
    }

    // MARK: Actions

    private func begin() async {
        speech.onFinish = { words in heard(words) }
        if isDemo {
            if request.listen { speech.showDemo(transcript: request.text) }
            return
        }
        if request.listen {
            await listen()
        } else {
            focused = true
        }
    }

    private func listen() async {
        cancelCountdown()
        focused = false
        prefix = trimmed
        await speech.start()
        if speech.problem != nil { focused = true }
    }

    private func heard(_ words: String) {
        let combined = [prefix, words].filter { !$0.isEmpty }.joined(separator: " ")
        text = combined
        guard !words.isEmpty else {
            focused = true
            return
        }
        startCountdown()
    }

    /// After you stop talking: plan in a moment unless you tap to edit.
    private func startCountdown() {
        countdown?.cancel()
        countdownProgress = 0
        withAnimation(.linear(duration: 1.8)) { countdownProgress = 1 }
        countdown = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 1_800_000_000)
            guard !Task.isCancelled else { return }
            submit()
        }
    }

    private func cancelCountdown() {
        countdown?.cancel()
        countdown = nil
        countdownProgress = 0
    }

    private func submit() {
        let value = trimmed
        guard !value.isEmpty else { return }
        cancelCountdown()
        speech.stop()
        onPlan(value)
        dismiss()
    }

    private func close() {
        cancelCountdown()
        speech.stop()
        dismiss()
    }
}

/// The big round mic. Rings breathe with your voice while it listens.
struct MicButton: View {
    var isListening: Bool
    var level: Double
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            ZStack {
                if isListening {
                    Circle()
                        .fill(Color.accentColor.opacity(0.18))
                        .scaleEffect(1 + level * 0.9)
                    Circle()
                        .fill(Color.accentColor.opacity(0.28))
                        .scaleEffect(1 + level * 0.45)
                }
                Circle()
                    .fill(isListening ? Color.red : Color.accentColor)
                Image(systemName: isListening ? "stop.fill" : "mic.fill")
                    .font(.system(size: 24, weight: .semibold))
                    .foregroundStyle(.white)
                    .contentTransition(.symbolEffect(.replace))
            }
            .frame(width: 64, height: 64)
            .animation(.easeOut(duration: 0.12), value: level)
            .animation(.spring(duration: 0.3), value: isListening)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(isListening ? "Stop listening" : "Speak")
    }
}
