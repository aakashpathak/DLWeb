import Foundation

struct PlanningResult: Sendable {
    var task: PlanTask
    /// Set when the smart planner wants one fact before the plan is right.
    var question: String?
}

/// What the edit sheet can change.
struct TaskEdit: Equatable, Sendable {
    var title: String
    var anchor: Date?
    var finishBy: Date?
    var location: String?
    var travelMinutes: Int?
    var isAway: Bool
    var needsGetReady: Bool
    var repeatRule: RepeatRule

    init(task: PlanTask) {
        title = task.title
        anchor = task.anchorRequested ?? task.anchor
        finishBy = task.finishBy
        location = task.location
        travelMinutes = task.travelMinutes
        isAway = task.isAway
        needsGetReady = task.needsGetReady
        repeatRule = task.repeatRule
    }
}

/// One place that decides how a task gets planned: smart when it's set up,
/// the offline rules otherwise or when the network fails.
struct PlanningEngine: Sendable {
    var smart: SmartPlannerConfig
    var prefs: Prefs
    var calendar: Calendar
    var transport: SmartPlanner.Transport?

    init(smart: SmartPlannerConfig, prefs: Prefs, calendar: Calendar, transport: SmartPlanner.Transport? = nil) {
        self.smart = smart
        self.prefs = prefs
        self.calendar = calendar
        self.transport = transport
    }

    private var planner: SmartPlanner {
        var p = SmartPlanner(config: smart)
        if let transport { p.transport = transport }
        return p
    }

    func plan(text: String, now: Date) async -> PlanningResult {
        guard smart.isEnabled else { return PlanningResult(task: rulesTask(text: text, now: now)) }
        do {
            let plan = try await planner.plan(text: text, prefs: prefs, now: now, calendar: calendar)
            return PlanningResult(task: plan.makeTask(rawText: text, now: now, calendar: calendar), question: plan.questions.first)
        } catch {
            var task = rulesTask(text: text, now: now)
            task.note = "Planned offline. " + (error.localizedDescription)
            return PlanningResult(task: task)
        }
    }

    func rulesTask(text: String, now: Date) -> PlanTask {
        let parsed = TaskParser.parse(text, now: now, calendar: calendar)
        var task = RulesPlanner.makeTask(RulesPlanner.request(from: parsed, rawText: text), prefs: prefs, now: now, calendar: calendar)
        task.note = RulesPlanner.note(for: parsed)
        return task
    }

    /// Applies an edit. If only the time moved (same part of the day), the plan just
    /// slides; a changed travel time resizes the travel step; anything else plans again.
    func apply(_ edit: TaskEdit, to original: PlanTask, now: Date) async -> PlanTask {
        var task = original
        task.title = edit.title.trimmed.isEmpty ? original.title : edit.title.trimmed
        task.location = edit.location?.trimmed.isEmpty == false ? edit.location?.trimmed : nil
        task.isAway = edit.isAway
        task.travelMinutes = edit.isAway ? edit.travelMinutes : nil
        task.needsGetReady = edit.needsGetReady
        task.repeatRule = edit.repeatRule
        task.anchorRequested = edit.anchor
        task.finishBy = edit.anchor == nil ? nil : edit.finishBy
        task.note = nil

        let oldAnchor = original.anchorRequested ?? original.anchor
        var needsReplan = task.title != original.title || task.isAway != original.isAway
            || task.needsGetReady != original.needsGetReady || (task.location ?? "") != (original.location ?? "")
            || (oldAnchor == nil) != (edit.anchor == nil)
        if !needsReplan, let old = oldAnchor, let new = edit.anchor, crossesPartOfDay(old, new) {
            needsReplan = true
        }

        if !needsReplan && original.source == .smart {
            if task.travelMinutes != original.travelMinutes {
                if let i = task.steps.firstIndex(where: { $0.kind == .travel }), let travel = task.travelMinutes {
                    let pad = Int((Double(travel) * Double(prefs[.trafficPct]) / 100).rounded(.up))
                    task.steps[i].durationMinutes = travel + pad
                    task.steps[i].title = "Travel\(task.location.map { " to \($0)" } ?? "") (\(travel) min + \(pad) min traffic)"
                } else {
                    needsReplan = true
                }
            }
            if !needsReplan {
                task.relayout(calendar: calendar)
                return task
            }
        }

        if smart.isEnabled {
            let text = correctedText(original: original, edited: task)
            if let plan = try? await planner.plan(text: text, prefs: prefs, now: now, calendar: calendar) {
                var fresh = plan.makeTask(rawText: original.rawText, now: now, calendar: calendar)
                fresh.id = original.id
                fresh.createdAt = original.createdAt
                fresh.title = task.title
                fresh.repeatRule = task.repeatRule
                keepTicks(from: original, into: &fresh)
                return fresh
            }
            task.note = "Planned offline. Smart planning didn’t answer."
        }

        // Offline rebuild with the edited facts.
        let request = RulesPlanner.Request(title: task.title, rawText: original.rawText, anchor: task.anchorRequested,
                                           finishBy: task.finishBy, deadline: task.deadline, location: task.location,
                                           travelMinutes: task.travelMinutes, isAway: task.isAway,
                                           needsGetReady: task.needsGetReady, repeatRule: task.repeatRule)
        var rebuilt = RulesPlanner.makeTask(request, prefs: prefs, now: now, calendar: calendar)
        rebuilt.id = original.id
        rebuilt.createdAt = original.createdAt
        rebuilt.note = task.note
        keepTicks(from: original, into: &rebuilt)
        return rebuilt
    }

    /// Moving 8 AM to 6 PM changes what the morning needs; moving to the next day doesn't.
    private func crossesPartOfDay(_ a: Date, _ b: Date) -> Bool {
        let ha = calendar.component(.hour, from: a), hb = calendar.component(.hour, from: b)
        return (ha < 11) != (hb < 11) || abs(ha - hb) >= 3
    }

    private func correctedText(original: PlanTask, edited: PlanTask) -> String {
        var facts: [String] = []
        if let anchor = edited.anchorRequested {
            let f = DateFormatter()
            f.locale = Locale(identifier: "en_US_POSIX")
            f.calendar = calendar
            f.timeZone = calendar.timeZone
            f.dateFormat = "EEEE yyyy-MM-dd HH:mm"
            facts.append("it starts \(f.string(from: anchor))")
            if let finishBy = edited.finishBy { facts.append("everything must be done by \(f.string(from: finishBy))") }
        } else {
            facts.append("there is no time yet")
        }
        if edited.isAway {
            if let place = edited.location { facts.append("it's at \(place)") }
            if let travel = edited.travelMinutes { facts.append("it's \(travel) minutes away") }
        } else {
            facts.append("I don't have to go anywhere")
        }
        facts.append(edited.needsGetReady ? "I need to shower and get ready first" : "I don't need to shower or get ready")
        return "\(edited.title). \(original.rawText)\nCorrections: " + facts.joined(separator: "; ") + "."
    }

    private func keepTicks(from original: PlanTask, into task: inout PlanTask) {
        let done = Set(original.steps.filter(\.isDone).map { $0.title.lowercased() })
        for i in task.steps.indices where done.contains(task.steps[i].title.lowercased()) {
            task.steps[i].isDone = true
        }
    }
}
