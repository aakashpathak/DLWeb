import Foundation
import Observation

struct AppSettings: Codable, Equatable, Sendable {
    var notificationsEnabled = true
    var serverURL = ""
    var hasSeenWelcome = false

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        notificationsEnabled = (try? c.decodeIfPresent(Bool.self, forKey: .notificationsEnabled)) ?? true
        serverURL = (try? c.decodeIfPresent(String.self, forKey: .serverURL)) ?? ""
        hasSeenWelcome = (try? c.decodeIfPresent(Bool.self, forKey: .hasSeenWelcome)) ?? false
    }
}

/// What gets written to disk.
struct StoreSnapshot: Codable, Sendable {
    var version = 1
    var tasks: [PlanTask] = []
    var prefs = Prefs()
    var settings = AppSettings()

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        version = (try? c.decodeIfPresent(Int.self, forKey: .version)) ?? 1
        tasks = (try? c.decodeIfPresent([PlanTask].self, forKey: .tasks)) ?? []
        prefs = (try? c.decodeIfPresent(Prefs.self, forKey: .prefs)) ?? Prefs()
        settings = (try? c.decodeIfPresent(AppSettings.self, forKey: .settings)) ?? AppSettings()
    }
}

/// All tasks and settings, saved as one JSON file on the phone.
@MainActor
@Observable
final class TaskStore {
    private(set) var tasks: [PlanTask]
    var prefs: Prefs { didSet { changed() } }
    var settings: AppSettings { didSet { changed() } }
    /// The next copy of a repeating task that was just created, for a banner.
    private(set) var lastSpawned: PlanTask?

    @ObservationIgnored let fileURL: URL?
    @ObservationIgnored var calendar: Calendar = .current
    @ObservationIgnored var onChange: (() -> Void)?
    @ObservationIgnored private var pendingSave: Task<Void, Never>?

    init(fileURL: URL?, seed: StoreSnapshot? = nil) {
        self.fileURL = fileURL
        let snapshot = seed ?? TaskStore.read(fileURL) ?? StoreSnapshot()
        tasks = snapshot.tasks
        prefs = snapshot.prefs
        settings = snapshot.settings
    }

    static var defaultFileURL: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSTemporaryDirectory())
        return base.appendingPathComponent("Runway", isDirectory: true).appendingPathComponent("store.json")
    }

    // MARK: Reading

    func task(_ id: UUID) -> PlanTask? { tasks.first { $0.id == id } }

    private func index(_ id: UUID) -> Int? { tasks.firstIndex { $0.id == id } }

    // MARK: Changing

    func add(_ task: PlanTask) {
        tasks.insert(task, at: 0)
        changed()
    }

    func update(_ task: PlanTask) {
        guard let i = index(task.id) else { return }
        var copy = task
        copy.updatedAt = AppClock.now
        tasks[i] = copy
        changed()
    }

    func remove(_ id: UUID) {
        tasks.removeAll { $0.id == id }
        changed()
    }

    func removeAll() {
        tasks.removeAll()
        changed()
    }

    func setStep(_ stepID: UUID, of taskID: UUID, done: Bool) {
        guard let i = index(taskID), let j = tasks[i].index(of: stepID) else { return }
        tasks[i].steps[j].isDone = done
        tasks[i].updatedAt = AppClock.now
        if done && tasks[i].steps.allSatisfy(\.isDone) {
            finish(at: i)
        } else if !done && tasks[i].isDone {
            tasks[i].isDone = false
            tasks[i].completedAt = nil
        }
        changed()
    }

    func toggleStep(_ stepID: UUID, of taskID: UUID) {
        guard let task = task(taskID), let step = task.steps.first(where: { $0.id == stepID }) else { return }
        setStep(stepID, of: taskID, done: !step.isDone)
    }

    func complete(_ taskID: UUID) {
        guard let i = index(taskID) else { return }
        for j in tasks[i].steps.indices { tasks[i].steps[j].isDone = true }
        finish(at: i)
        changed()
    }

    func reopen(_ taskID: UUID) {
        guard let i = index(taskID) else { return }
        tasks[i].isDone = false
        tasks[i].completedAt = nil
        for j in tasks[i].steps.indices { tasks[i].steps[j].isDone = false }
        changed()
    }

    /// "Shower actually takes me 35 minutes." Moves the plan; optionally remembers it.
    func setDuration(_ minutes: Int, of stepID: UUID, in taskID: UUID, remember: Bool) {
        guard let i = index(taskID), let j = tasks[i].index(of: stepID) else { return }
        let step = tasks[i].steps[j]
        tasks[i].steps[j].durationMinutes = max(0, minutes)
        if tasks[i].isTimed { tasks[i].relayout(calendar: calendar) }
        if step.kind == .travel {
            let pad = 1 + Double(prefs[.trafficPct]) / 100
            tasks[i].travelMinutes = Int((Double(minutes) / pad).rounded())
        }
        tasks[i].updatedAt = AppClock.now
        if remember, let key = step.prefKey {
            prefs[key] = max(0, minutes) // didSet saves
        } else {
            changed()
        }
    }

    func clearLastSpawned() { lastSpawned = nil }

    private func finish(at i: Int) {
        tasks[i].isDone = true
        tasks[i].completedAt = AppClock.now
        guard let next = tasks[i].nextOccurrence(calendar: calendar, now: AppClock.now) else { return }
        let exists = tasks.contains { $0.title == next.title && $0.anchor == next.anchor && !$0.isDone }
        if !exists {
            tasks.insert(next, at: 0)
            lastSpawned = next
        }
    }

    // MARK: Saving

    private func changed() {
        onChange?()
        scheduleSave()
    }

    private func scheduleSave() {
        guard fileURL != nil else { return }
        pendingSave?.cancel()
        pendingSave = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            self?.saveNow()
        }
    }

    func saveNow() {
        guard let fileURL else { return }
        var snapshot = StoreSnapshot()
        snapshot.tasks = tasks
        snapshot.prefs = prefs
        snapshot.settings = settings
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        encoder.outputFormatting = [.sortedKeys]
        do {
            try FileManager.default.createDirectory(at: fileURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try encoder.encode(snapshot).write(to: fileURL, options: [.atomic])
        } catch {
            #if DEBUG
            print("Runway: save failed: \(error)")
            #endif
        }
    }

    func exportJSON() -> String {
        var snapshot = StoreSnapshot()
        snapshot.tasks = tasks
        snapshot.prefs = prefs
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        return (try? encoder.encode(snapshot)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
    }

    /// Reads the saved file. A file that can't be read is kept aside, never overwritten.
    static func read(_ url: URL?) -> StoreSnapshot? {
        guard let url, let data = try? Data(contentsOf: url) else { return nil }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        if let snapshot = try? decoder.decode(StoreSnapshot.self, from: data) { return snapshot }
        let aside = url.deletingLastPathComponent().appendingPathComponent("store-unreadable-\(Int(Date().timeIntervalSince1970)).json")
        try? FileManager.default.moveItem(at: url, to: aside)
        return nil
    }
}
