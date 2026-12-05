// macOS 26.4+. One fresh, on-device session per input. No tools or conversation history.
import Foundation
import FoundationModels

struct Field: Decodable { let name: String; let options: [String] }
struct Input: Decodable { let id, instructions, prompt: String; let fields: [Field] }
struct Output: Encodable {
    let id, raw: String
    let error: String?
    let latencyMs, inputTextTokens, outputTextTokens: Int
}

@available(macOS 26.4, *)
func run() async throws {
    let model = SystemLanguageModel.default
    guard case .available = model.availability else { throw NSError(domain: "On-device model unavailable", code: 1) }
    while let line = readLine() {
        let input = try JSONDecoder().decode(Input.self, from: Data(line.utf8))
        let session = LanguageModelSession(model: model, instructions: input.instructions)
        let start = ProcessInfo.processInfo.systemUptime
        var raw = ""
        var failure: String?
        do {
            let properties = input.fields.map { field in
                DynamicGenerationSchema.Property(name: field.name, schema: .init(name: field.name + "Value", anyOf: field.options))
            }
            let schema = try GenerationSchema(root: DynamicGenerationSchema(name: "ElectricalMeasurement", properties: properties), dependencies: [])
            let reply = try await session.respond(to: input.prompt, schema: schema, options: .init(sampling: .greedy, maximumResponseTokens: 384))
            raw = reply.content.jsonString
        } catch { failure = String(describing: error) }
        let elapsed = Int((ProcessInfo.processInfo.systemUptime - start) * 1000)
        let output = Output(id: input.id, raw: raw, error: failure, latencyMs: elapsed,
                            inputTextTokens: try await model.tokenCount(for: input.instructions + "\n" + input.prompt),
                            outputTextTokens: raw.isEmpty ? 0 : try await model.tokenCount(for: raw))
        print(String(decoding: try JSONEncoder().encode(output), as: UTF8.self))
    }
}

if #available(macOS 26.4, *) { try await run() } else { throw NSError(domain: "Requires macOS 26.4", code: 1) }
