import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

struct SmartPlannerConfig: Equatable, Sendable {
    var apiKey: String = ""
    var serverURL: String = ""
    var serverToken: String = ""

    var usesServer: Bool { !serverURL.trimmed.isEmpty }
    var isEnabled: Bool { usesServer || !apiKey.trimmed.isEmpty }
}

enum SmartPlannerError: LocalizedError, Equatable {
    case notConfigured
    case badKey
    case forbidden(String)
    case rateLimited
    case busy
    case refused
    case cutOff
    case badRequest(String)
    case badReply
    case offline
    case server(Int, String)

    var errorDescription: String? {
        switch self {
        case .notConfigured: "Smart planning is off."
        case .badKey: "That API key was rejected."
        case .forbidden(let m): m.isEmpty ? "This key isn’t allowed to plan. Check billing." : m
        case .rateLimited: "Too many plans at once. Try again in a moment."
        case .busy: "The planning service is busy. Try again in a moment."
        case .refused: "This request couldn’t be planned."
        case .cutOff: "The plan came back cut off."
        case .badRequest(let m): m.isEmpty ? "The planning request was rejected." : m
        case .badReply: "The plan came back in a shape Runway didn’t understand."
        case .offline: "No connection."
        case .server(let code, let m): m.isEmpty ? "Server error \(code)." : m
        }
    }
}

/// Talks to the Claude API directly (with the person's key) or to a Runway server.
struct SmartPlanner: Sendable {
    static let model = "claude-sonnet-5-5"
    static let apiVersion = "2026-10-21"
    static let fallbackBeta = "server-side-fallback-2026-07-01"
    static let messagesURL = URL(string: "https://api.anthropic.com/v1/messages")!

    typealias Transport = @Sendable (URLRequest) async throws -> (Data, URLResponse)

    var config: SmartPlannerConfig
    var transport: Transport = { request in try await URLSession.shared.data(for: request) }

    /// Plans one request. Returns the model's plan; `makeTask` lays it out.
    func plan(text: String, prefs: Prefs, now: Date, calendar: Calendar) async throws -> ModelPlan {
        guard config.isEnabled else { throw SmartPlannerError.notConfigured }
        if config.usesServer { return try await planViaServer(text: text, prefs: prefs, now: now, calendar: calendar) }

        // Try the full request first; if the API rejects an optional setting, fall back step by step.
        let attempts: [(structured: Bool, fallback: Bool)] = [(true, true), (true, false), (false, false)]
        var lastError: Error = SmartPlannerError.badReply
        for attempt in attempts {
            let request = try makeRequest(text: text, prefs: prefs, now: now, calendar: calendar,
                                          structured: attempt.structured, fallback: attempt.fallback)
            do {
                let body = try await send(request)
                return try Self.parseMessage(body)
            } catch SmartPlannerError.badRequest(let message) {
                lastError = SmartPlannerError.badRequest(message)
                continue
            }
        }
        throw lastError
    }

    func makeRequest(text: String, prefs: Prefs, now: Date, calendar: Calendar, structured: Bool, fallback: Bool) throws -> URLRequest {
        var request = URLRequest(url: Self.messagesURL)
        request.httpMethod = "POST"
        request.timeoutInterval = 45
        request.setValue("application/json", forHTTPHeaderField: "content-type")
        request.setValue(config.apiKey.trimmed, forHTTPHeaderField: "x-api-key")
        request.setValue(Self.apiVersion, forHTTPHeaderField: "anthropic-version")
        if fallback { request.setValue(Self.fallbackBeta, forHTTPHeaderField: "anthropic-beta") }

        var outputConfig: [String: Any] = ["effort": "low"]
        if structured { outputConfig["format"] = ["type": "json_schema", "schema": PlanPrompt.schema] }
        var body: [String: Any] = [
            "model": Self.model,
            "max_tokens": 8000,
            "output_config": outputConfig,
            "system": [["type": "text", "text": PlanPrompt.system(prefs: prefs, includeSchema: !structured)]],
            "messages": [["role": "user", "content": PlanPrompt.userMessage(text: text, now: now, calendar: calendar)]],
        ]
        if fallback { body["fallbacks"] = "default" }
        request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [.sortedKeys])
        return request
    }

    private func send(_ request: URLRequest) async throws -> Data {
        let result: (Data, URLResponse)
        do {
            result = try await transport(request)
        } catch let error as URLError {
            throw error.code == .timedOut ? SmartPlannerError.busy : SmartPlannerError.offline
        }
        let (data, response) = result
        guard let http = response as? HTTPURLResponse else { throw SmartPlannerError.badReply }
        let message = Self.errorMessage(data)
        switch http.statusCode {
        case 200..<300: return data
        case 400: throw SmartPlannerError.badRequest(message)
        case 401: throw SmartPlannerError.badKey
        case 403: throw SmartPlannerError.forbidden(message)
        case 429: throw SmartPlannerError.rateLimited
        case 500...599: throw SmartPlannerError.busy
        default: throw SmartPlannerError.server(http.statusCode, message)
        }
    }

    static func errorMessage(_ data: Data) -> String {
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return "" }
        if let error = json["error"] as? [String: Any], let message = error["message"] as? String { return message }
        if let message = json["error"] as? String { return message }
        return ""
    }

    /// Reads a Messages API response: checks the stop reason, finds the text block by type.
    static func parseMessage(_ data: Data) throws -> ModelPlan {
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { throw SmartPlannerError.badReply }
        let stop = json["stop_reason"] as? String
        if stop == "refusal" { throw SmartPlannerError.refused }
        let blocks = json["content"] as? [[String: Any]] ?? []
        guard let text = blocks.first(where: { $0["type"] as? String == "text" })?["text"] as? String else {
            throw stop == "max_tokens" ? SmartPlannerError.cutOff : SmartPlannerError.badReply
        }
        return try decodePlan(fromText: text)
    }

    /// Accepts bare JSON, JSON in a code fence, or JSON with words around it.
    static func decodePlan(fromText text: String) throws -> ModelPlan {
        let decoder = JSONDecoder()
        var candidates = [text]
        if let fenced = text.firstMatch(#"```(?:json)?\s*([\s\S]*?)```"#)?.group(1) { candidates.append(fenced) }
        if let open = text.firstIndex(of: "{"), let close = text.lastIndex(of: "}"), open < close {
            candidates.append(String(text[open...close]))
        }
        for candidate in candidates {
            if let plan = try? decoder.decode(ModelPlan.self, from: Data(candidate.utf8)), !plan.steps.isEmpty { return plan }
        }
        throw SmartPlannerError.badReply
    }

    // MARK: Runway server

    private func planViaServer(text: String, prefs: Prefs, now: Date, calendar: Calendar) async throws -> ModelPlan {
        guard let base = Self.serverBase(config.serverURL) else { throw SmartPlannerError.server(0, "That server address doesn’t look right.") }
        var request = URLRequest(url: base.appendingPathComponent("plan"))
        request.httpMethod = "POST"
        request.timeoutInterval = 60
        request.setValue("application/json", forHTTPHeaderField: "content-type")
        if !config.serverToken.trimmed.isEmpty {
            request.setValue("Bearer \(config.serverToken.trimmed)", forHTTPHeaderField: "authorization")
        }
        let iso = ISO8601DateFormatter()
        let body: [String: Any] = ["text": text, "prefs": prefs.minutes, "tz": calendar.timeZone.identifier, "now": iso.string(from: now)]
        request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [.sortedKeys])
        let data: Data
        do {
            data = try await send(request)
        } catch SmartPlannerError.badKey {
            throw SmartPlannerError.server(401, "Wrong server password.")
        }
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let draft = json["draft"] as? [String: Any],
              let draftData = try? JSONSerialization.data(withJSONObject: draft),
              let plan = try? JSONDecoder().decode(ModelPlan.self, from: draftData) else {
            throw SmartPlannerError.server(0, "Your Runway server needs an update (it didn’t send a draft plan).")
        }
        return plan
    }

    static func serverBase(_ raw: String) -> URL? {
        var s = raw.trimmed
        guard !s.isEmpty else { return nil }
        if !s.lowercased().hasPrefix("http") { s = "https://" + s }
        while s.hasSuffix("/") { s.removeLast() }
        if s.hasSuffix("/plan") { s.removeLast(5) }
        return URL(string: s)
    }

    // MARK: Settings → Test

    /// One tiny request; returns a sentence for the settings screen.
    func check() async throws -> String {
        guard config.isEnabled else { throw SmartPlannerError.notConfigured }
        let started = Date()
        if config.usesServer {
            guard let base = Self.serverBase(config.serverURL) else { throw SmartPlannerError.server(0, "That server address doesn’t look right.") }
            var request = URLRequest(url: base.appendingPathComponent("health"))
            request.timeoutInterval = 15
            _ = try await send(request)
            return "Connected to your Runway server."
        }
        var request = URLRequest(url: Self.messagesURL)
        request.httpMethod = "POST"
        request.timeoutInterval = 30
        request.setValue("application/json", forHTTPHeaderField: "content-type")
        request.setValue(config.apiKey.trimmed, forHTTPHeaderField: "x-api-key")
        request.setValue(Self.apiVersion, forHTTPHeaderField: "anthropic-version")
        let body: [String: Any] = [
            "model": Self.model,
            "max_tokens": 16,
            "output_config": ["effort": "low"],
            "messages": [["role": "user", "content": "Reply with the single word: ready"]],
        ]
        request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [.sortedKeys])
        _ = try await send(request)
        let seconds = Date().timeIntervalSince(started)
        return String(format: "Smart planning works (%.1fs round trip).", seconds)
    }
}
