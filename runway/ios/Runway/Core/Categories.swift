import Foundation

/// Offline knowledge base: what kind of thing is this task, and what does it take?
struct TaskCategory: Sendable, Equatable {
    struct Item: Sendable, Equatable {
        let title: String
        let minutes: Int
    }

    let id: String
    let label: String
    let symbol: String
    let search: String?
    let pattern: String
    /// true = you go somewhere, false = you don't, nil = depends on what was said.
    let away: Bool?
    let getReady: Bool
    let arriveEarly: Int?
    let bring: [String]
    let booking: [Item]
    let nightPrep: [Item]
    let duration: Int

    static func == (a: TaskCategory, b: TaskCategory) -> Bool { a.id == b.id }

    static func classify(_ title: String, fallback: String = "") -> TaskCategory {
        for text in [title, fallback] where !text.isEmpty {
            if let hit = all.first(where: { text.matches($0.pattern) }) { return hit }
        }
        return generic
    }

    static let all: [TaskCategory] = [
        TaskCategory(
            id: "medical", label: "Appointment", symbol: "cross.case", search: "doctor",
            pattern: #"\b(doctor|dr\.?|dentist|dental|physical|check ?up|clinic|hospital|therapy|therapist|psychiatrist|optometrist|eye exam|vet|pediatrician|derm|dermatologist|appointment|appt|blood work|lab work|vaccine|shot|physio|chiro)\b"#,
            away: true, getReady: true, arriveEarly: nil,
            bring: ["Insurance card + ID", "Meds list + questions"],
            booking: [
                Item(title: "Have a provider? If not, search “{what} near me” and pick one", minutes: 5),
                Item(title: "Check which days and times they have open", minutes: 3),
                Item(title: "Book it: call or use their online scheduler", minutes: 5),
                Item(title: "Ask about fasting, records, or arriving early", minutes: 2),
            ],
            nightPrep: [], duration: 60),
        TaskCategory(
            id: "car", label: "Car service", symbol: "car", search: "oil change",
            pattern: #"\b(oil change|oil|mechanic|tires?|tyres?|brakes?|car wash|inspection|smog|emissions|car service|service the car|jiffy|windshield|alignment|registration|detail(ing)?)\b"#,
            away: true, getReady: false, arriveEarly: nil,
            bring: ["Car keys + registration", "Something to do while you wait"],
            booking: [
                Item(title: "Have a shop you like? If not, search “{what} near me”", minutes: 5),
                Item(title: "Check their hours and if they take walk-ins", minutes: 3),
                Item(title: "Find a 90-minute window that fits their hours", minutes: 3),
                Item(title: "Book it, or pick the morning you’ll walk in", minutes: 5),
                Item(title: "Plan the wait: something to do or a ride home", minutes: 2),
            ],
            nightPrep: [], duration: 90),
        TaskCategory(
            id: "flight", label: "Flight", symbol: "airplane", search: nil,
            pattern: #"\b(flight|airport|fly|flying|plane|boarding|terminal)\b"#,
            away: true, getReady: true, arriveEarly: 120,
            bring: ["ID / passport", "Phone charger", "Boarding pass"],
            booking: [
                Item(title: "Confirm the flight time and airport in your email", minutes: 3),
                Item(title: "Check in online and save the boarding pass", minutes: 5),
                Item(title: "Decide how you’re getting to the airport", minutes: 3),
            ],
            nightPrep: [Item(title: "Pack your bag tonight, not in the morning", minutes: 30)],
            duration: 180),
        TaskCategory(
            id: "work", label: "Work", symbol: "briefcase", search: nil,
            pattern: #"\b(interview|meeting|presentation|demo|standup|1:1|one on one|client|pitch|review|conference|office|work)\b"#,
            away: nil, getReady: true, arriveEarly: nil,
            bring: ["Laptop + charger", "Notes"],
            booking: [
                Item(title: "Write down the one outcome you want", minutes: 3),
                Item(title: "Prep the material: slides, notes, questions", minutes: 20),
                Item(title: "Confirm the time and the place or video link", minutes: 2),
            ],
            nightPrep: [], duration: 60),
        TaskCategory(
            id: "grooming", label: "Haircut & salon", symbol: "scissors", search: "barber",
            pattern: #"\b(haircut|hair cut|barber|salon|nails|manicure|pedicure|massage|spa|waxing|brows)\b"#,
            away: true, getReady: false, arriveEarly: nil, bring: [],
            booking: [
                Item(title: "Pick the place: your usual or “{what} near me”", minutes: 3),
                Item(title: "Check open slots and book online or by phone", minutes: 5),
            ],
            nightPrep: [], duration: 45),
        TaskCategory(
            id: "admin", label: "Paperwork errand", symbol: "doc.text", search: nil,
            pattern: #"\b(dmv|passport|bank|notary|post office|usps|ups|fedex|social security|court|license|permit|visa|embassy|consulate|title|tax|irs|insurance office)\b"#,
            away: true, getReady: true, arriveEarly: nil,
            bring: ["ID + their documents", "Payment method"],
            booking: [
                Item(title: "Look up which documents you need, screenshot the list", minutes: 5),
                Item(title: "Check if they need an appointment and book it", minutes: 5),
                Item(title: "Put the documents in one folder", minutes: 10),
            ],
            nightPrep: [], duration: 60),
        TaskCategory(
            id: "shopping", label: "Errand", symbol: "bag", search: nil,
            pattern: #"\b(grocery|groceries|costco|target|walmart|trader joe|whole foods|store|shopping|buy|pick up|pickup|return|returns|pharmacy|cvs|walgreens|prescription|home depot|ikea|mall)\b"#,
            away: true, getReady: false, arriveEarly: nil,
            bring: ["The list", "Bags or returns"],
            booking: [
                Item(title: "Write the list of what you actually need", minutes: 5),
                Item(title: "Check store hours and pick a quiet time", minutes: 2),
            ],
            nightPrep: [], duration: 45),
        TaskCategory(
            id: "fitness", label: "Workout", symbol: "figure.run", search: nil,
            pattern: #"\b(gym|workout|work out|run|running|yoga|pilates|swim|class|practice|training|hike|bike ride|cycling)\b"#,
            away: true, getReady: false, arriveEarly: nil,
            bring: ["Shoes, water, headphones"],
            booking: [
                Item(title: "Pick the day and time and put it in your calendar", minutes: 2),
                Item(title: "Pack the bag the night before", minutes: 5),
            ],
            nightPrep: [], duration: 60),
        TaskCategory(
            id: "social", label: "Social", symbol: "person.2", search: nil,
            pattern: #"\b(dinner|lunch|brunch|coffee|drinks|party|birthday|wedding|date|hang ?out|meet up|meetup|friends?|family|movie|concert|show|game)\b"#,
            away: true, getReady: true, arriveEarly: nil,
            bring: ["Anything you promised to bring", "Charged phone"],
            booking: [
                Item(title: "Confirm the time and place with them", minutes: 2),
                Item(title: "Pick what you’re wearing now, not at the last minute", minutes: 3),
            ],
            nightPrep: [], duration: 120),
        TaskCategory(
            id: "kids", label: "Kids", symbol: "figure.and.child.holdinghands", search: nil,
            pattern: #"\b(school|daycare|kid|kids|son|daughter|drop ?off|pick ?up the kids|recital|pta|parent)\b"#,
            away: true, getReady: false, arriveEarly: nil,
            bring: ["Their bag, snack, water bottle"],
            booking: [Item(title: "Confirm the exact time and where to be", minutes: 2)],
            nightPrep: [], duration: 30),
        TaskCategory(
            id: "call", label: "Call or message", symbol: "phone", search: nil,
            pattern: #"\b(call|phone|text|email|e-mail|message|reply|respond|follow up|cancel|renew|dispute|customer service|support)\b"#,
            away: false, getReady: false, arriveEarly: nil, bring: [],
            booking: [
                Item(title: "Find the number or account info and keep it open", minutes: 3),
                Item(title: "Write two lines: what you want, what you’ll say first", minutes: 3),
                Item(title: "Do it: set a 10-minute timer and start", minutes: 10),
                Item(title: "Note the outcome: reference number, next step", minutes: 2),
            ],
            nightPrep: [], duration: 15),
        TaskCategory(
            id: "chore", label: "Home", symbol: "house", search: nil,
            pattern: #"\b(laundry|dishes|clean|cleaning|vacuum|tidy|organize|declutter|trash|garbage|recycling|bills?|budget|paperwork|taxes|filing|fix|repair|garden|mow|water the plants|cook|meal prep)\b"#,
            away: false, getReady: false, arriveEarly: nil, bring: [],
            booking: [
                Item(title: "Set a 15-minute timer. You only have to start", minutes: 15),
                Item(title: "Do one visible chunk: one surface, one basket", minutes: 15),
                Item(title: "Stop, look at what’s done, decide on another 15", minutes: 1),
            ],
            nightPrep: [], duration: 45),
    ]

    static let generic = TaskCategory(
        id: "generic", label: "Task", symbol: "checklist", search: nil, pattern: "(?!)",
        away: nil, getReady: false, arriveEarly: nil, bring: [],
        booking: [
            Item(title: "Write one sentence: what does done look like?", minutes: 2),
            Item(title: "Find the very first physical action", minutes: 2),
            Item(title: "Do that first action now: 10 minutes, then stop", minutes: 10),
        ],
        nightPrep: [], duration: 60)
}
