import Foundation
import FoundationModels

@available(macOS 26.4, *)
struct NominateTool: Tool {
    let description = "Record the proposed engineering operation and the reported operands. This tool records a nomination and does not execute it."

    typealias Arguments = GeneratedContent
    let parameters: GenerationSchema

    init() throws {
        let text = DynamicGenerationSchema(type: String.self)
        let schema = DynamicGenerationSchema(name: "Nomination", properties: [
            .init(name: "operation", schema: text),
            .init(name: "operands", schema: text),
        ])
        parameters = try GenerationSchema(root: schema, dependencies: [])
    }

    func call(arguments: GeneratedContent) async throws -> String {
        return "Nomination recorded. The operation and its applicability have not been verified."
    }
}

@available(macOS 26.4, *)
@main struct SemanticProbe {
    struct Request: Decodable {
        let system: String
        let user: String
        let tools: Bool
    }

    static func main() async throws {
        let request = try JSONDecoder().decode(Request.self, from: FileHandle.standardInput.readDataToEndOfFile())
        let model = SystemLanguageModel.default
        let session = LanguageModelSession(model: model, tools: request.tools ? [try NominateTool()] : [], instructions: request.system)
        let start = Date()
        let reply = try await session.respond(to: request.user, options: .init(sampling: .greedy, maximumResponseTokens: 700))
        let calls = session.transcript.flatMap { entry -> [String] in
            guard case let .toolCalls(calls) = entry else { return [] }
            return calls.map { $0.arguments.jsonString }
        }
        let response: [String: Any] = [
            "raw": reply.content,
            "toolCalls": calls,
            "inputTextTokens": try await model.tokenCount(for: request.system + "\n" + request.user),
            "outputTextTokens": try await model.tokenCount(for: reply.content),
            "elapsedMs": Int(Date().timeIntervalSince(start) * 1000),
        ]
        FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: response))
    }
}
