export const inquiryErrors: Readonly<Record<string,string>> = {
  VEHICLE_CONTEXT_REQUIRED: "Which vehicle is this for? Add its year, make and model to the message, or choose Add vehicle.",
  COMPANY_PROVIDER_NOT_APPROVED: "Use an exact part number or catalog component. AI interpretation is unavailable for this company dataset.",
  VEHICLE_CONTEXT_CONFLICT: "Which vehicle should I use? Edit the selected vehicle or update the vehicle in your message.",
  CONVERSATION_VEHICLE_CONFLICT: "Is this for a different vehicle? Start a new inquiry to keep the answers in this conversation tied to its original vehicle.",
  ENQUIRY_INTENT_REQUIRED: "Would you like price and stock, or vehicle compatibility? Add that to the inquiry.",
  ONE_PRODUCT_REFERENCE_REQUIRED: "Which part number should we check first?",
  SELECT_LISTED_PRODUCT: "Choose one of the listed products to continue.",
  PROVIDER_NOT_CONFIGURED: "AI interpretation is unavailable in this workspace. You can still check an exact catalog reference.",
  PROVIDER_UNAVAILABLE: "The AI provider is unavailable. Your draft is saved in this composer.",
  PROVIDER_TIMEOUT: "The AI provider timed out. Your draft is still here.",
  AUTHENTICATION_REQUIRED: "Your session has expired. Sign in again to continue.",
};
