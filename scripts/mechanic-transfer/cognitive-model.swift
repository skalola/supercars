// Local evaluation transport. The Node planner supplies the same bounded JSON schema used by Groq.
import Foundation
import FoundationModels

@available(macOS 26.4, *)
func schema(_ json: [String:Any], _ name: String) throws -> DynamicGenerationSchema {
    if let choices=json["enum"] as? [String] { return .init(name:name,anyOf:choices) }
    switch json["type"] as? String {
    case "object":
        guard let properties=json["properties"] as? [String:[String:Any]], let order=json["required"] as? [String] else {break}
        let fields = try order.map { key in
            guard let field=properties[key] else { throw NSError(domain:"Missing schema property",code:1) }
            // The parts tool contract permits nullable scalar fields. The local wire adapter
            // encodes an absent optional property as null only for those declared fields.
            if let alternatives = field["anyOf"] as? [[String:Any]], alternatives.count == 2,
               alternatives.contains(where: { $0["type"] as? String == "null" }),
               let scalar = alternatives.first(where: { ["string", "integer"].contains($0["type"] as? String ?? "") }) {
                return DynamicGenerationSchema.Property(name:key,description:field["description"] as? String,
                    schema:try schema(scalar,name+key.capitalized),isOptional:true)
            }
            return DynamicGenerationSchema.Property(name:key,description:field["description"] as? String,schema:try schema(field,name+key.capitalized))
        }
        return .init(name:name,properties:fields)
    case "array":
        guard let item=json["items"] as? [String:Any] else {break}
        return .init(arrayOf:try schema(item,name+"Item"), minimumElements:json["minItems"] as? Int, maximumElements:json["maxItems"] as? Int)
    case "string":return .init(type:String.self)
    case "integer":return .init(type:Int.self)
    default:break
    }
    throw NSError(domain:"Unsupported schema",code:1)
}
@available(macOS 26.4, *)
func run() async throws {
    let model=SystemLanguageModel.default
    guard case .available = model.availability else { throw NSError(domain:"On-device model unavailable",code:1) }
    while let line=readLine() {
        guard let request=try JSONSerialization.jsonObject(with:Data(line.utf8)) as? [String:Any],
              let def=request["schema"] as? [String:Any], let instructions=request["system"] as? String, let prompt=request["user"] as? String
        else {throw NSError(domain:"Invalid request",code:1)}
        let session=LanguageModelSession(model:model,instructions:instructions), start=Date()
        let contract=try GenerationSchema(root:schema(def,"EngineeringPlan"),dependencies:[])
        let reply=try await session.respond(to:prompt,schema:contract,options:.init(sampling:.greedy,maximumResponseTokens:800))
        let raw=reply.content.jsonString
        let output:[String:Any]=["raw":raw,"model":"Apple SystemLanguageModel","inputTextTokens":try await model.tokenCount(for:instructions+"\n"+prompt),"outputTextTokens":try await model.tokenCount(for:raw),"elapsedMs":Int(Date().timeIntervalSince(start)*1000)]
        print(String(decoding:try JSONSerialization.data(withJSONObject:output),as:UTF8.self))
    }
}
if #available(macOS 26.4, *) { try await run() }
