// The same chronological reports go through the public owner UI and the metered shop endpoint.
export const workshopConversation = [
  { report: "I hear a hum while driving.", expected: /same hum present or absent when the car was stopped/i },
  { report: "The hum is absent at a standstill.", expected: /tires, wheel bearings and driveline components/i },
  { report: "Correction: the hum is audible at a standstill.", expected: /road-wheel rotation cannot explain that occurrence/i },
  { report: "Separate issue: the radiator fan was commanded on. The fan stayed still. Does this prove the motor failed?", expected: /feed and ground under load/i },
  { report: "My brake pedal just sank to the floor.", expected: /stop as safely.*keep the vehicle parked.*(?:arrange|call for) roadside assistance or towing.*do not drive/i },
];
