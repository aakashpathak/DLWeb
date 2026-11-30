import Foundation

/// Sample plans for screenshots (`-RunwayDemo YES`). Never saved.
enum DemoData {
    static let dentistID = UUID(uuidString: "5A7E1C3B-0000-4000-8000-000000000001")!

    /// 6:02 AM today: the dentist plan is mid-shower.
    static var now: Date {
        Calendar.current.date(bySettingHour: 6, minute: 2, second: 0, of: Date()) ?? Date()
    }

    /// No plans yet: what a new person sees after the welcome screen.
    static func emptySnapshot() -> StoreSnapshot {
        var snapshot = StoreSnapshot()
        snapshot.settings.hasSeenWelcome = true
        return snapshot
    }

    static func snapshot() -> StoreSnapshot {
        let cal = Calendar.current
        let now = self.now
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = cal
        f.timeZone = cal.timeZone
        f.dateFormat = "yyyy-MM-dd'T'HH:mm"
        func at(_ days: Int, _ h: Int, _ m: Int) -> String {
            let day = cal.date(byAdding: .day, value: days, to: cal.startOfDay(for: now)) ?? now
            return f.string(from: cal.date(bySettingHour: h, minute: m, second: 0, of: day) ?? day)
        }
        func plan(_ json: String, raw: String) -> PlanTask? {
            (try? SmartPlanner.decodePlan(fromText: json))?.makeTask(rawText: raw, now: now.addingTimeInterval(-86400), calendar: cal)
        }

        var tasks: [PlanTask] = []

        if var dentist = plan(#"""
        {"title":"Dentist cleaning","kind":"timed","anchor":"\#(at(0, 8, 0))","finishBy":null,"deadline":null,"location":"Bright Smile Dental","travelMin":45,"repeat":"none","summary":"Early start, drive with a traffic pad","questions":[],
         "steps":[{"title":"Insurance card and ID by the door, set alarm","durationMin":10,"when":"night_before","kind":"prep"},
          {"title":"Wake up (alarm + snooze time)","durationMin":15,"when":"before","kind":"wake"},
          {"title":"Bathroom, water, meds","durationMin":10,"when":"before","kind":"prep"},
          {"title":"Shower","durationMin":20,"when":"before","kind":"prep"},
          {"title":"Get dressed","durationMin":10,"when":"before","kind":"prep"},
          {"title":"Breakfast (sit down for it)","durationMin":15,"when":"before","kind":"prep"},
          {"title":"Grab insurance card, ID, questions","durationMin":5,"when":"before","kind":"transition"},
          {"title":"Out the door: keys, phone, wallet","durationMin":10,"when":"before","kind":"transition"},
          {"title":"Drive to Bright Smile (45 min + traffic)","durationMin":55,"when":"before","kind":"travel"},
          {"title":"Arrive early and breathe","durationMin":10,"when":"before","kind":"buffer"},
          {"title":"Dentist cleaning","durationMin":60,"when":"anchor","kind":"anchor"}]}
        """#, raw: "Dentist cleaning today at 8, it's 45 minutes away") {
            dentist.id = dentistID
            for i in dentist.steps.indices where i < 3 { dentist.steps[i].isDone = true }
            tasks.append(dentist)
        }

        if let dinner = plan(#"""
        {"title":"Dinner with Sam","kind":"timed","anchor":"\#(at(0, 19, 0))","finishBy":null,"deadline":null,"location":"Canlis","travelMin":25,"repeat":"none","summary":"Shower after work, leave with time to spare","questions":[],
         "steps":[{"title":"Stop work and wrap up","durationMin":10,"when":"before","kind":"transition"},
          {"title":"Shower","durationMin":20,"when":"before","kind":"prep"},
          {"title":"Get dressed","durationMin":15,"when":"before","kind":"prep"},
          {"title":"Grab the gift and charged phone","durationMin":5,"when":"before","kind":"transition"},
          {"title":"Drive to Canlis (25 min + traffic)","durationMin":30,"when":"before","kind":"travel"},
          {"title":"Arrive early","durationMin":10,"when":"before","kind":"buffer"},
          {"title":"Dinner with Sam","durationMin":120,"when":"anchor","kind":"anchor"}]}
        """#, raw: "Dinner with Sam at Canlis tonight at 7, 25 minutes away") {
            tasks.append(dinner)
        }

        if let run = plan(#"""
        {"title":"Weekly long run","kind":"timed","anchor":"\#(at(1, 6, 0))","finishBy":"\#(at(1, 9, 0))","deadline":null,"location":null,"travelMin":null,"repeat":"weekly","summary":"Run early, reset before work","questions":[],
         "steps":[{"title":"Lay out kit, charge watch, set alarm","durationMin":10,"when":"night_before","kind":"prep"},
          {"title":"Wake up","durationMin":15,"when":"before","kind":"wake"},
          {"title":"Water and a small snack","durationMin":15,"when":"before","kind":"prep"},
          {"title":"Kit on: shoes, watch, keys","durationMin":15,"when":"before","kind":"transition"},
          {"title":"Run 12 miles","durationMin":180,"when":"anchor","kind":"anchor"},
          {"title":"Stretch, shower, breakfast","durationMin":40,"when":"after","kind":"prep"}]}
        """#, raw: "Run 12 miles every week, takes me three hours, ready for work by 9") {
            tasks.append(run)
        }

        var oil = RulesPlanner.makeTask(.init(title: "Get my oil changed", rawText: "Get my oil changed by Friday"),
                                        prefs: Prefs(), now: now, calendar: cal)
        oil.deadline = cal.date(byAdding: .day, value: 3, to: cal.startOfDay(for: now))
        oil.steps[0].isDone = true
        tasks.append(oil)

        tasks.append(RulesPlanner.makeTask(.init(title: "Call the insurance company", rawText: "Call the insurance company"),
                                           prefs: Prefs(), now: now, calendar: cal))

        var passport = RulesPlanner.makeTask(.init(title: "Renew passport photos", rawText: "Renew passport photos"),
                                             prefs: Prefs(), now: now, calendar: cal)
        passport.isDone = true
        passport.completedAt = now.addingTimeInterval(-86400)
        for i in passport.steps.indices { passport.steps[i].isDone = true }
        tasks.append(passport)

        var snapshot = StoreSnapshot()
        snapshot.tasks = tasks
        snapshot.settings.hasSeenWelcome = true
        return snapshot
    }
}
