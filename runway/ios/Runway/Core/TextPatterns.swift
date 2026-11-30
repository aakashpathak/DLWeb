import Foundation

/// Small, cached NSRegularExpression helpers used by the offline parser.
enum TextPattern {
    private static var cache: [String: NSRegularExpression] = [:]
    private static let lock = NSLock()

    static func regex(_ pattern: String, caseInsensitive: Bool = true) -> NSRegularExpression {
        let key = (caseInsensitive ? "i:" : "s:") + pattern
        lock.lock()
        defer { lock.unlock() }
        if let cached = cache[key] { return cached }
        let options: NSRegularExpression.Options = caseInsensitive ? [.caseInsensitive] : []
        let compiled: NSRegularExpression
        do {
            compiled = try NSRegularExpression(pattern: pattern, options: options)
        } catch {
            assertionFailure("Bad pattern \(pattern): \(error)")
            compiled = try! NSRegularExpression(pattern: "(?!)", options: [])
        }
        cache[key] = compiled
        return compiled
    }
}

struct PatternMatch {
    let text: String
    let result: NSTextCheckingResult

    var range: Range<String.Index> { Range(result.range, in: text) ?? text.startIndex..<text.startIndex }
    var value: String { String(text[range]) }

    func group(_ index: Int) -> String? {
        guard index < result.numberOfRanges else { return nil }
        let r = result.range(at: index)
        guard r.location != NSNotFound, let rr = Range(r, in: text) else { return nil }
        return String(text[rr])
    }
}

extension String {
    func firstMatch(_ pattern: String, caseInsensitive: Bool = true) -> PatternMatch? {
        let re = TextPattern.regex(pattern, caseInsensitive: caseInsensitive)
        guard let r = re.firstMatch(in: self, range: NSRange(startIndex..., in: self)) else { return nil }
        return PatternMatch(text: self, result: r)
    }

    func matches(_ pattern: String, caseInsensitive: Bool = true) -> Bool {
        firstMatch(pattern, caseInsensitive: caseInsensitive) != nil
    }

    func replacingPattern(_ pattern: String, with template: String, caseInsensitive: Bool = true) -> String {
        let re = TextPattern.regex(pattern, caseInsensitive: caseInsensitive)
        return re.stringByReplacingMatches(in: self, range: NSRange(startIndex..., in: self), withTemplate: template)
    }

    /// Replace one match's exact range (not the first look-alike) with `replacement`.
    func replacing(_ match: PatternMatch, with replacement: String = " ") -> String {
        var copy = self
        copy.replaceSubrange(match.range, with: replacement)
        return copy
    }

    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }

    var collapsedSpaces: String { replacingPattern(#"\s+"#, with: " ").trimmed }
}
