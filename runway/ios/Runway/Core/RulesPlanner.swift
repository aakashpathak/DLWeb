import Foundation

/// The offline planner. It picks steps and durations from the category
/// knowledge base and the person's own durations, then hands them to
/// `PlanLayout` for the clock times, exactly like the smart planner.
enum RulesPlanner {
    struct Request: Sendable {
        var title: String
        var rawText: String
        var anchor: Date?
        var finishBy: Date?
        var deadline: Date?
        var location: String?
        var travelMinutes: Int?
        var isAway: Bool?
        var needsGetReady: Bool?
        var repeatRule: RepeatRule = .none
    }

    static func request(from parsed: ParsedTask, rawText: String) -> Request {
        Request(title: parsed.title, rawText: rawText, anchor: parsed.anchor, deadline: parsed.deadline,
                location: parsed.location, travelMinutes: parsed.travelMinutes)
    }

    static func makeTask(_ r: Request, prefs: Prefs, now: Date, calendar: Calendar) -> PlanTask {
        let category = TaskCategory.classify(r.title, fallback: r.rawText)
        let away = r.isAway ?? category.away ?? (r.travelMinutes != nil || r.location != nil)
        let getReady = r.needsGetReady ?? category.getReady
        var task = PlanTask(title: r.title, rawText: r.rawText, createdAt: now, anchor: r.anchor, finishBy: r.finishBy,
                            deadline: r.deadline, location: r.location, travelMinutes: away ? r.travelMinutes : nil,
                            isAway: away, needsGetReady: getReady, repeatRule: r.repeatRule, source: .rules, steps: [])
        if let anchor = r.anchor {
            task.steps = dayOfSteps(r, category: category, anchor: anchor, away: away, getReady: getReady,
                                    prefs: prefs, calendar: calendar)
            task.relayout(calendar: calendar)
        } else {
            task.steps = projectSteps(title: r.title, category: category)
        }
        return task
    }

    static func projectSteps(title: String, category: TaskCategory) -> [PlanStep] {
        let what = category.search ?? shortWhat(title)
        var steps = category.booking.map { item in
            PlanStep(title: item.title.replacingOccurrences(of: "{what}", with: what), durationMinutes: item.minutes,
                     phase: .before, kind: .research)
        }
        steps.append(setTimeStep())
        return steps
    }

    static func setTimeStep() -> PlanStep {
        PlanStep(title: "Pick a time. Runway plans the rest backwards", durationMinutes: 1, phase: .before, kind: .setTime)
    }

    /// Builds the day's steps last-to-first, like planning backwards on paper.
    static func dayOfSteps(_ r: Request, category: TaskCategory, anchor: Date, away: Bool, getReady: Bool,
                           prefs: Prefs, calendar: Calendar) -> [PlanStep] {
        var chain: [PlanStep] = [PlanStep(title: r.title, durationMinutes: category.duration, phase: .anchor, kind: .anchor)]
        let travel = away ? (r.travelMinutes ?? prefs[.defaultTravel]) : 0
        let traffic = Int((Double(travel) * Double(prefs[.trafficPct]) / 100).rounded(.up))
        let isMeal = r.title.matches(#"\b(dinner|lunch|brunch|breakfast|coffee|drinks|happy hour)\b"#)

        if away {
            let arriveEarly = category.arriveEarly ?? prefs[.arriveEarly]
            let place = r.location.map { " at \($0)" } ?? ""
            chain.append(PlanStep(title: "Arrive\(place) early and breathe", durationMinutes: arriveEarly,
                                  phase: .before, kind: .buffer, prefKey: category.arriveEarly == nil ? .arriveEarly : nil))
            let destination = r.location.map { " to \($0)" } ?? ""
            let pad = traffic > 0 ? " + \(traffic) min traffic" : ""
            chain.append(PlanStep(title: "Travel\(destination) (\(travel) min\(pad))", durationMinutes: travel + traffic,
                                  phase: .before, kind: .travel))
            chain.append(PlanStep(title: "Out the door: shoes, keys, phone, wallet", durationMinutes: prefs[.outTheDoor],
                                  phase: .before, kind: .transition, prefKey: .outTheDoor))
        }

        // When do you have to start moving? That decides whether this is a morning routine.
        let minutesBefore = chain.dropFirst().reduce(0) { $0 + $1.durationMinutes }
        let leaveAt = anchor.addingTimeInterval(-TimeInterval(minutesBefore) * 60)
        let leaveHour = Double(calendar.component(.hour, from: leaveAt)) + Double(calendar.component(.minute, from: leaveAt)) / 60
        let morning = leaveHour < 11
        let meal = isMeal ? nil : mealStep(leaveHour: leaveHour, prefs: prefs)

        if away && !category.bring.isEmpty {
            chain.append(PlanStep(title: "Grab: " + category.bring.joined(separator: " · "), durationMinutes: 3,
                                  phase: .before, kind: .transition))
        }
        let wake = PlanStep(title: "Wake up (alarm + snooze time)", durationMinutes: prefs[.wakeUpBuffer], phase: .before,
                            kind: .wake, prefKey: .wakeUpBuffer)
        let bathroom = PlanStep(title: "Bathroom, water, meds", durationMinutes: prefs[.bathroom], phase: .before,
                                kind: .prep, prefKey: .bathroom)
        let dress = PlanStep(title: "Get dressed", durationMinutes: prefs[.dress], phase: .before, kind: .prep, prefKey: .dress)
        let shower = PlanStep(title: "Shower", durationMinutes: prefs[.shower], phase: .before, kind: .prep, prefKey: .shower)
        func windDown(_ title: String) -> PlanStep {
            PlanStep(title: title, durationMinutes: prefs[.windDown], phase: .before, kind: .transition, prefKey: .windDown)
        }

        if getReady {
            if let meal { chain.append(meal) }
            chain.append(dress)
            chain.append(shower)
            if morning { chain += [bathroom, wake] } else { chain.append(windDown("Stop what you’re doing and start getting ready")) }
        } else if away {
            if morning {
                if let meal { chain.append(meal) }
                chain += [dress, bathroom, wake]
            } else {
                chain.append(windDown("Stop what you’re doing and wrap up"))
            }
        } else {
            chain.append(windDown("Stop what you’re doing and wrap up"))
        }

        var steps = Array(chain.reversed())
        if morning && away {
            var night = category.nightPrep.map {
                PlanStep(title: $0.title, durationMinutes: $0.minutes, phase: .nightBefore, kind: .prep)
            }
            let what = category.bring.isEmpty ? "your bag" : "what you’re bringing"
            night.append(PlanStep(title: "Lay out clothes and \(what), set your alarm", durationMinutes: 10,
                                  phase: .nightBefore, kind: .prep))
            steps = night + steps
        }
        return steps
    }

    private static func mealStep(leaveHour h: Double, prefs: Prefs) -> PlanStep? {
        if h >= 5 && h < 10.5 {
            return PlanStep(title: "Breakfast (sit down for it)", durationMinutes: prefs[.breakfast], phase: .before,
                            kind: .prep, prefKey: .breakfast)
        }
        if h >= 11 && h < 14 {
            return PlanStep(title: "Lunch before you go", durationMinutes: prefs[.meal], phase: .before, kind: .prep, prefKey: .meal)
        }
        if h >= 17 && h < 20.5 {
            return PlanStep(title: "Eat something first", durationMinutes: prefs[.meal], phase: .before, kind: .prep, prefKey: .meal)
        }
        return nil
    }

    static func shortWhat(_ title: String) -> String {
        let s = title.replacingPattern(#"^(get|go|do|make|have|book|schedule|take)\s+(my|the|a|an)?\s*"#, with: "").trimmed
        return s.isEmpty ? "this" : s
    }

    /// Notes for the card when the offline parser had to guess.
    static func note(for parsed: ParsedTask) -> String? {
        if parsed.hints.contains(.guessedAmPm) { return "I guessed AM or PM. Tap Edit if the time is wrong." }
        if parsed.hints.contains(.noTime) { return "I heard the day but not the time. Tap Edit to set it." }
        if parsed.hints.contains(.vagueTime) { return "I picked a time from “morning/evening”. Tap Edit to adjust." }
        return nil
    }
}
