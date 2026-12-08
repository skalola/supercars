// Development fixture. A known identifier checks observation retention across a correction.
import Foundation
import FoundationModels
struct Lookup: Tool {
    let name = "readFixture"
    let description = "Read the verified test fixture identifier for a named node."
    typealias Arguments = GeneratedContent
    let parameters = try! GenerationSchema(root: DynamicGenerationSchema(name:"FixtureQuery",properties:[
        .init(name:"node",schema:.init(type:String.self))
    ]),dependencies:[])
    func call(arguments: Arguments) async throws -> String {
        let node: String = try arguments.value(forProperty:"node")
        return node.lowercased() == "outlet" ? "fixture K739" : "unknown node"
    }
}
@main struct Probe {
    static func main() async throws {
        let model = SystemLanguageModel.default
        guard case .available = model.availability else { throw NSError(domain:"local model unavailable",code:1) }
        let tools: [any Tool] = [Lookup()]
        let instructions = "Use readFixture for fixture identifiers. Preserve corrections and the most recent measurement."
        let session = LanguageModelSession(model:model,tools:tools,instructions:instructions)
        let question = "Inlet was 14 kPa. Correction: inlet was 19 kPa. Read the verified fixture identifier for the outlet."
        let start = Date()
        let reply = try await session.respond(to:question, options:.init(sampling:.greedy,maximumResponseTokens:160))
        let follow = try await session.respond(to:"Give only the corrected inlet reading and outlet fixture identifier.", options:.init(sampling:.greedy,maximumResponseTokens:80))
        var calls = 0
        for entry in session.transcript { if case .toolCalls(let batch) = entry { calls += batch.count } }
        let result:[String:Any] = ["contextCapacity":model.contextSize,"toolSchemaTokens":try await model.tokenCount(for:tools),
            "promptTokens":try await model.tokenCount(for:question),"instructionTokens":try await model.tokenCount(for:instructions),
            "transcriptTokens":try await model.tokenCount(for:Array(session.transcript)), "calls":calls,
            "foundIdentifier":reply.content.contains("K739"),"retainedCorrection":follow.content.contains("19") && follow.content.contains("K739"),
            "elapsedMs":Int(Date().timeIntervalSince(start)*1000)]
        print(String(decoding:try JSONSerialization.data(withJSONObject:result,options:.sortedKeys),as:UTF8.self))
    }
}
