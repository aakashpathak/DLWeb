import Foundation
import Speech
import AVFoundation
import Observation

/// On-device dictation for the mic button. Stops by itself after a short pause.
@MainActor
@Observable
final class SpeechRecognizer {
    enum Status: Equatable {
        case idle
        case listening
        case unavailable(String)
    }

    var transcript = ""
    var status: Status = .idle
    /// 0…1 microphone level, for the pulsing rings.
    var level: Double = 0

    var isListening: Bool { status == .listening }
    var problem: String? {
        if case .unavailable(let message) = status { return message }
        return nil
    }

    @ObservationIgnored var onFinish: ((String) -> Void)?
    private let engine = AVAudioEngine()
    @ObservationIgnored private var request: SFSpeechAudioBufferRecognitionRequest?
    @ObservationIgnored private var recognition: SFSpeechRecognitionTask?
    @ObservationIgnored private var silenceWatch: Task<Void, Never>?
    @ObservationIgnored private var limitWatch: Task<Void, Never>?
    @ObservationIgnored private var generation = 0

    func start() async {
        guard status != .listening else { return }
        transcript = ""
        guard await Self.authorize() else {
            status = .unavailable("Allow Microphone and Speech Recognition for Runway in Settings, or type it.")
            return
        }
        guard let recognizer = SFSpeechRecognizer(locale: Locale.current) ?? SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
              recognizer.isAvailable else {
            status = .unavailable("Voice isn’t available right now. Type it instead.")
            return
        }
        do {
            try begin(with: recognizer)
            status = .listening
        } catch {
            stopAudio()
            status = .unavailable("Couldn’t start the microphone. Type it instead.")
        }
    }

    /// Ends listening and hands the words to `onFinish`.
    func finish() {
        guard status == .listening else { return }
        let words = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
        stopAudio()
        status = .idle
        onFinish?(words)
    }

    /// Ends listening and throws the words away.
    func stop() {
        guard status == .listening else { return }
        stopAudio()
        status = .idle
    }

    /// Screenshot mode: look like it's listening without touching the microphone.
    func showDemo(transcript: String) {
        self.transcript = transcript
        level = 0.55
        status = .listening
    }

    private func begin(with recognizer: SFSpeechRecognizer) throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.record, mode: .measurement, options: [.duckOthers])
        try session.setActive(true, options: .notifyOthersOnDeactivation)

        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        request.addsPunctuation = true
        request.taskHint = .dictation
        if recognizer.supportsOnDeviceRecognition { request.requiresOnDeviceRecognition = true }
        self.request = request

        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else { throw SpeechError.noMicrophone }
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format,
                         block: Self.tapBlock(request: request) { [weak self] value in
                             Task { @MainActor in self?.level = value }
                         })
        engine.prepare()
        try engine.start()

        generation += 1
        let current = generation
        recognition = recognizer.recognitionTask(with: request, resultHandler: Self.resultHandler { [weak self] text, isFinal, failed in
            Task { @MainActor in self?.receive(text: text, isFinal: isFinal, failed: failed, generation: current) }
        })

        limitWatch?.cancel()
        limitWatch = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 45_000_000_000)
            guard !Task.isCancelled else { return }
            self?.finish()
        }
    }

    private func receive(text: String?, isFinal: Bool, failed: Bool, generation: Int) {
        guard generation == self.generation, status == .listening else { return }
        if let text, !text.isEmpty {
            transcript = text
            armSilenceWatch()
        }
        if isFinal || failed { finish() }
    }

    /// 1.6 seconds of quiet after you've said something means you're done.
    private func armSilenceWatch() {
        silenceWatch?.cancel()
        silenceWatch = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 1_600_000_000)
            guard !Task.isCancelled else { return }
            self?.finish()
        }
    }

    private func stopAudio() {
        silenceWatch?.cancel()
        limitWatch?.cancel()
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio()
        recognition?.cancel()
        request = nil
        recognition = nil
        level = 0
        generation += 1
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    nonisolated private static func authorize() async -> Bool {
        let speech = await withCheckedContinuation { (continuation: CheckedContinuation<Bool, Never>) in
            SFSpeechRecognizer.requestAuthorization { status in
                continuation.resume(returning: status == .authorized)
            }
        }
        guard speech else { return false }
        return await AVAudioApplication.requestRecordPermission()
    }

    // These run on audio / recognition threads, so they are built outside the main actor.

    nonisolated private static func tapBlock(request: SFSpeechAudioBufferRecognitionRequest,
                                             onLevel: @escaping @Sendable (Double) -> Void) -> AVAudioNodeTapBlock {
        { buffer, _ in
            request.append(buffer)
            onLevel(level(of: buffer))
        }
    }

    nonisolated private static func resultHandler(_ deliver: @escaping @Sendable (String?, Bool, Bool) -> Void)
        -> (SFSpeechRecognitionResult?, Error?) -> Void {
        { result, error in
            deliver(result?.bestTranscription.formattedString, result?.isFinal ?? false, error != nil)
        }
    }

    nonisolated static func level(of buffer: AVAudioPCMBuffer) -> Double {
        guard let samples = buffer.floatChannelData?[0] else { return 0 }
        let count = Int(buffer.frameLength)
        guard count > 0 else { return 0 }
        var sum: Float = 0
        for i in 0..<count { sum += samples[i] * samples[i] }
        let rms = (sum / Float(count)).squareRoot()
        let decibels = 20 * log10(max(rms, 0.000_01))
        return Double(min(max((decibels + 50) / 50, 0), 1))
    }
}

enum SpeechError: Error {
    case noMicrophone
}
