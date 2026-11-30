import Foundation

/// The instructions and JSON schema for the smart planner. The model only
/// chooses steps, their order and durations; `PlanLayout` does the clock math.
enum PlanPrompt {
    /// Stable across requests (cacheable). Anything that changes per request goes in `userMessage`.
    static func system(prefs: Prefs, includeSchema: Bool) -> String {
        let p = prefs
        var text = """
        You plan for Runway, an app for people with ADHD. They plan the event but forget the transitions (waking up, showering, finding keys, traffic), so they end up late. Turn one spoken request into a short list of steps.

        You choose the steps, their order and their durations. The app computes every clock time backwards from the anchor, so never do time arithmetic and never put clock times in step titles or the summary.

        Fields:
        - anchor: when the main activity starts or they must be there, local time YYYY-MM-DDTHH:MM. If they only said when they leave ("leave at six"), make leaving the anchor step, or make the activity right after leaving the anchor.
        - finishBy: a hard time by which everything must be over ("ready for work by 9", "done before the nanny leaves at 3"), else null. Include the activity and anything after it (shower, eat) so it all fits.
        - steps: when="before" in chronological order, starting with waking up for early starts; exactly one when="anchor" step for the activity itself with its real duration; when="after" only for what must happen after it before they're free; at most one when="night_before" step for early starts (lay things out, set the alarm).
        - Include the real transitions: stop and switch (or wake up), bathroom, shower, get dressed, a meal when a mealtime is crossed, grab what they need, out the door, travel with about 20% traffic padding, arrive early.
        - No time said (a project): kind="project", anchor=null, 3 to 6 tiny steps of 2 to 10 minutes with when="before": find the place, check hours, pick a window, book it, plan the wait. The app adds the final "pick a time" step.
        - Their own numbers beat the defaults. Defaults in minutes: wake up and snooze \(p[.wakeUpBuffer]), bathroom \(p[.bathroom]), shower \(p[.shower]), get dressed \(p[.dress]), breakfast \(p[.breakfast]), other meals \(p[.meal]), stop and switch \(p[.windDown]), out the door \(p[.outTheDoor]), arrive early \(p[.arriveEarly]), travel when unknown \(p[.defaultTravel]).
        - repeat: daily, weekdays or weekly only if they said it repeats.
        - Titles: short, concrete, imperative, at most 8 words. The task title: at most 6 words, no times.
        - summary: at most 8 words about the plan, no clock times.
        - questions: empty unless a vital fact is missing and can't be sensibly assumed. At most one.
        """
        if includeSchema {
            text += "\n\nReply with ONLY a JSON object that matches this schema, no prose and no markdown:\n" + schemaJSON
        }
        return text
    }

    static func userMessage(text: String, now: Date, calendar: Calendar) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = calendar
        f.timeZone = calendar.timeZone
        f.dateFormat = "EEEE yyyy-MM-dd HH:mm"
        return "Now: \(f.string(from: now)) (\(calendar.timeZone.identifier))\nRequest: \(text)"
    }

    /// Only keywords structured outputs supports: no `minimum`, nullable fields via `anyOf`.
    static let schemaJSON = #"""
    {"type":"object","additionalProperties":false,"required":["title","kind","anchor","finishBy","deadline","location","travelMin","repeat","summary","questions","steps"],"properties":{"title":{"type":"string"},"kind":{"type":"string","enum":["timed","project"]},"anchor":{"anyOf":[{"type":"string"},{"type":"null"}]},"finishBy":{"anyOf":[{"type":"string"},{"type":"null"}]},"deadline":{"anyOf":[{"type":"string"},{"type":"null"}]},"location":{"anyOf":[{"type":"string"},{"type":"null"}]},"travelMin":{"anyOf":[{"type":"integer"},{"type":"null"}]},"repeat":{"type":"string","enum":["none","daily","weekdays","weekly"]},"summary":{"type":"string"},"questions":{"type":"array","items":{"type":"string"}},"steps":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["title","durationMin","when","kind"],"properties":{"title":{"type":"string"},"durationMin":{"type":"integer"},"when":{"type":"string","enum":["night_before","before","anchor","after"]},"kind":{"type":"string","enum":["wake","prep","transition","travel","buffer","anchor","research","action"]}}}}}}
    """#

    static var schema: [String: Any] {
        let data = Data(schemaJSON.utf8)
        return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
    }
}

/// The plan exactly as the model (or a Runway server) returns it.
struct ModelPlan: Decodable, Sendable {
    struct Step: Decodable, Sendable {
        var title: String
        var durationMin: Int
        var when: String
        var kind: String

        enum CodingKeys: String, CodingKey { case title, durationMin, when, kind }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            title = (try? c.decode(String.self, forKey: .title)) ?? ""
            durationMin = ModelPlan.lenientInt(c, .durationMin) ?? 0
            when = (try? c.decode(String.self, forKey: .when)) ?? "before"
            kind = (try? c.decode(String.self, forKey: .kind)) ?? "action"
        }
    }

    var title: String
    var kind: String
    var anchor: String?
    var finishBy: String?
    var deadline: String?
    var location: String?
    var travelMin: Int?
    var repeatRule: String
    var summary: String
    var questions: [String]
    var steps: [Step]

    enum CodingKeys: String, CodingKey {
        case title, kind, anchor, finishBy, deadline, location, travelMin, summary, questions, steps
        case repeatRule = "repeat"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        title = (try? c.decode(String.self, forKey: .title)) ?? "Task"
        kind = (try? c.decode(String.self, forKey: .kind)) ?? "project"
        anchor = try? c.decodeIfPresent(String.self, forKey: .anchor)
        finishBy = try? c.decodeIfPresent(String.self, forKey: .finishBy)
        deadline = try? c.decodeIfPresent(String.self, forKey: .deadline)
        location = try? c.decodeIfPresent(String.self, forKey: .location)
        travelMin = ModelPlan.lenientInt(c, .travelMin)
        repeatRule = (try? c.decode(String.self, forKey: .repeatRule)) ?? "none"
        summary = (try? c.decode(String.self, forKey: .summary)) ?? ""
        questions = (try? c.decode([String].self, forKey: .questions)) ?? []
        steps = (try? c.decode([Step].self, forKey: .steps)) ?? []
    }

    static func lenientInt<K: CodingKey>(_ c: KeyedDecodingContainer<K>, _ key: K) -> Int? {
        if let i = try? c.decode(Int.self, forKey: key) { return i }
        if let d = try? c.decode(Double.self, forKey: key) { return Int(d.rounded()) }
        if let s = try? c.decode(String.self, forKey: key) { return Int(s) }
        return nil
    }

    /// Reads "2026-12-03T08:00" (or a longer ISO string) as wall-clock time in `calendar`'s zone.
    static func localDate(_ s: String?, calendar: Calendar, defaultHour: Int = 9) -> Date? {
        guard let s, let m = s.firstMatch(#"^\s*(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?"#) else { return nil }
        var c = DateComponents()
        c.year = Int(m.group(1) ?? "")
        c.month = Int(m.group(2) ?? "")
        c.day = Int(m.group(3) ?? "")
        c.hour = Int(m.group(4) ?? "") ?? defaultHour
        c.minute = Int(m.group(5) ?? "") ?? 0
        return calendar.date(from: c)
    }

    /// Turns the model's plan into a task with computed times.
    func makeTask(rawText: String, now: Date, calendar: Calendar) -> PlanTask {
        let anchorDate = kind == "timed" ? ModelPlan.localDate(anchor, calendar: calendar) : nil
        let cleanTitle = title.trimmed.isEmpty ? String(rawText.trimmed.prefix(60)) : String(title.trimmed.prefix(60))
        var planSteps: [PlanStep] = steps.compactMap { step in
            let t = step.title.trimmed
            guard !t.isEmpty else { return nil }
            let phase = StepPhase(rawValue: step.when) ?? .before
            let kind = StepKind(rawValue: step.kind) ?? (phase == .anchor ? .anchor : .action)
            return PlanStep(title: String(t.prefix(90)), durationMinutes: min(max(step.durationMin, 0), 720),
                            phase: phase, kind: kind, prefKey: ModelPlan.inferPrefKey(title: t, kind: kind))
        }
        let summaryText = summary
            .replacingPattern(#"\s*\b(?:at|by|until|from|before|after)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\b"#, with: "")
            .replacingPattern(#"\s+([,.;])"#, with: "$1")
            .collapsedSpaces
        var task = PlanTask(title: cleanTitle, rawText: rawText, createdAt: now, anchor: anchorDate,
                            finishBy: anchorDate == nil ? nil : ModelPlan.localDate(finishBy, calendar: calendar),
                            deadline: ModelPlan.localDate(deadline, calendar: calendar, defaultHour: 21),
                            location: location?.trimmed.isEmpty == false ? location?.trimmed : nil,
                            travelMinutes: travelMin.map { max(0, $0) },
                            isAway: travelMin != nil || planSteps.contains { $0.kind == .travel },
                            needsGetReady: planSteps.contains { $0.title.lowercased().contains("shower") },
                            repeatRule: RepeatRule(rawValue: repeatRule) ?? .none,
                            summary: String(summaryText.prefix(80)), source: .smart, steps: [])
        if anchorDate != nil {
            task.steps = planSteps
            task.relayout(calendar: calendar)
        } else {
            planSteps = planSteps.filter { $0.phase != .nightBefore }.map { step in
                var s = step
                s.phase = .before
                s.startAt = nil
                return s
            }
            planSteps.removeAll { $0.kind == .setTime }
            planSteps.append(RulesPlanner.setTimeStep())
            task.steps = planSteps
        }
        return task
    }

    /// Lets "Remember for future plans" work on smart plans too.
    static func inferPrefKey(title: String, kind: StepKind) -> PrefKey? {
        let t = title.lowercased()
        if kind == .wake || t.contains("wake") { return .wakeUpBuffer }
        if t.contains("shower") { return .shower }
        if t.contains("breakfast") { return .breakfast }
        if t.contains("dress") { return .dress }
        if t.contains("bathroom") || t.contains("meds") { return .bathroom }
        if t.contains("out the door") { return .outTheDoor }
        if kind == .buffer || t.hasPrefix("arrive") { return .arriveEarly }
        if t.contains("stop what") || t.contains("wrap up") { return .windDown }
        if t.contains("lunch") || t.contains("dinner") || t.contains("eat ") { return .meal }
        return nil
    }
}
