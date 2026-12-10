export const agentDemoReplayHash = "#play-demo";
export const agentDemoReplayEvent = "supercardash:replay-agent-demo";

export const agentDemoTopics = [
  { id: "product", label: "Vehicle insight" },
  { id: "capabilities", label: "Maintenance intelligence" },
  { id: "ecosystem", label: "Service intelligence" },
  { id: "repair", label: "Repair intelligence" },
  { id: "verification", label: "Parts intelligence" },
  { id: "brain", label: "Lifetime records" },
] as const;

export const adaptiveDemoClients = [
  { id: "retailer", label: "Parts retailers", request: "Which front pads fit this 458?" },
  { id: "service", label: "Service shops", request: "Open the brake report and check in the vehicle." },
  { id: "inventory", label: "Dealers & manufacturers", request: "Which vehicles in our fleet need service?" },
  { id: "platform", label: "Automotive platforms", request: "Send this vehicle’s intelligence to our platform." },
] as const;
