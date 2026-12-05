const displayDevice = "(?:diagnostic tablet|scan tablet|scan tool|scan app|scanner|dashboard)";
const displayChannel = "(?:numbers|values|readings|data|(?:live[- ]data|pid|position) (?:plot|graph|trace))";
const displayContent = String.raw`(?:(?:the )?${displayChannel} (?:shown |displayed )?(?:on|from) (?:the |my |our )?${displayDevice}|(?:the |my |our )?${displayDevice} (?:display|screen))`;
const recording = "(?:video|recording|clip|movie|photo|picture)";
const reporter = "(?:I|we|(?:a|my|our|the) (?:buddy|helper|mechanic|technician))";
const recordAction = String.raw`(?:${reporter} (?:filmed|recorded|videoed)(?: only)?|${reporter} took a ${recording} of)`;
const recordingSubject = String.raw`(?:(?:my |our |the )?(?:phone )?${recording} (?:is of|shows|captures)|(?:my |our |the )?(?:camera|phone) (?:was )?(?:pointed|aimed) at)`;
const recordingObject = new RegExp(String.raw`^(?:${recordAction}|${recordingSubject}) (.+?)(?: (?:the whole time|throughout))?$`, "i");
const displayedContent = new RegExp(`^${displayContent}$`, "i");

const screenCopy = "(?:screen[- ]?(?:shot|grab|capture)|screen recording)";
const scanSource = String.raw`(?:(?:the |my |our )?(?:scan data|scan[- ]tool (?:data|display)|scanner readings|diagnostic readout)|(?:the |my |our )?${displayDevice}(?: screen)?|${displayContent})`;
// Resolve the content inside the recording before assigning its evidence source.
const copyObject = new RegExp(String.raw`^(?:${reporter} (?:screen[- ]recorded|(?:took|saved|captured|made) (?:a |the )?${screenCopy} of)|(?:the |my |our )?${screenCopy} (?:shows|captures|is of)) (.+)$`, "i");
const explicitReadout = new RegExp(String.raw`^${scanSource}(?: during (?:a|the) [\w-]+ sweep)?$`, "i");
const plotReference = /^(?:its|that|this) (?:pid|position|live[- ]data) (?:plot|graph|trace)$/i;
const camera = "(borescope|inspection camera|endoscope)";
const endpoint = "((?:wastegate |actuator )?(?:arm|rod|linkage)|flap|shutter|valve) (?:in (?:the |its )?)?(open|closed|shut)(?: position)?";
const cameraView = new RegExp(String.raw`^(?:a |an |the |my |our )?${camera}(?: (?:feed|view|image))? (?:showing|of) (?:the |its )?${endpoint}$`, "i");
const imageFromCamera = new RegExp(String.raw`^(?:the |my |our |a )?(?:${screenCopy}|photo|frame|image) from (?:the |my |our |an? )?${camera} (?:shows|showed) (?:the |its )?${endpoint}$`, "i");
const mechanismOnScanner = new RegExp(String.raw`^(?:the |its )?(?:flap|shutter|rod|arm|valve|linkage)(?: position)? (?:moved|opened|closed|changed|rose|fell) on (?:the |my |our )?${displayDevice}$`, "i");
const scanReadout = /^(?:(?:the |my |our )?(?:scan tool|scan tablet|scanner) (?:says|shows|reports) (?:the )?[\w-]+ (?:moved|opened|closed)|(?:the )?[\w -]{0,30}scan (?:value|reading) (?:rose|fell|changed))$/i;

export type RecordedMeasurement =
  | { source: "displayRecording" | "scanReadout"; quantity: "displayedChannel" }
  | { source: "unlinkedPlot" }
  | { source: "cameraFrame"; camera: string; member: string; position: string };

export function recordedMeasurement(statement: string, followsScanReadout: boolean): RecordedMeasurement | undefined {
  const screenSubject = copyObject.exec(statement)?.[1];
  const content = screenSubject ?? recordingObject.exec(statement)?.[1];
  const frame = (content && cameraView.exec(content)) || imageFromCamera.exec(statement);
  if (frame) return { source: "cameraFrame", camera: frame[1].toLowerCase(), member: frame[2].toLowerCase(), position: frame[3].toLowerCase() };
  if (content && plotReference.test(content)) return followsScanReadout
    ? { source: "displayRecording", quantity: "displayedChannel" } : { source: "unlinkedPlot" };
  if ((screenSubject && explicitReadout.test(screenSubject)) || (content && displayedContent.test(content))) {
    return { source: "displayRecording", quantity: "displayedChannel" };
  }
  if (scanReadout.test(statement) || mechanismOnScanner.test(statement)) return { source: "scanReadout", quantity: "displayedChannel" };
}
