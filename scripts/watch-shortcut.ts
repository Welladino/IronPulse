/* Builds the IronPulse Watch shortcut (public/shortcuts/IronPulse.shortcut) from code, so nobody has to put it
 * together by hand in the Shortcuts app.
 *
 *   npm run shortcut:build            writes the unsigned shortcut and checks it with plutil
 *   npm run shortcut:build -- --sign  also signs it with `shortcuts sign --mode anyone` (macOS; contacts Apple)
 *
 * The shortcut is a thin loop. Each round it POSTs { action: "watch", key, choice, value } to the user's script and
 * does what the reply says (apps-script/Code.gs, watch_):
 *   kind "done"   → show the prompt and stop
 *   kind "menu"   → Choose from List (options), the pick is sent back as `choice`
 *   kind "number" → Ask for a number (default), the answer is sent back as `value`
 * So the flow lives in the script, and changing it never needs a new shortcut.
 * Two import questions ask for the script address and the shortcut key when someone adds it.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const OUT_DIR = join(ROOT, "public/shortcuts");
const UNSIGNED = join(ROOT, "scripts/.watch-shortcut.unsigned.shortcut");
const SIGNED = join(OUT_DIR, "IronPulse.shortcut");
/** Enough rounds for the longest step (Change… → weight → reps → saved). */
const ROUNDS = 8;

/* ---------- A tiny plist writer ---------- */

type P = string | number | boolean | P[] | { [k: string]: P };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function plist(v: P, pad = ""): string {
  if (typeof v === "string") return `${pad}<string>${esc(v)}</string>`;
  if (typeof v === "boolean") return `${pad}<${v}/>`;
  if (typeof v === "number") return `${pad}<integer>${Math.round(v)}</integer>`;
  if (Array.isArray(v)) return v.length ? `${pad}<array>\n${v.map((x) => plist(x, pad + "\t")).join("\n")}\n${pad}</array>` : `${pad}<array/>`;
  const keys = Object.keys(v);
  if (!keys.length) return `${pad}<dict/>`;
  return `${pad}<dict>\n${keys.map((k) => `${pad}\t<key>${esc(k)}</key>\n${plist(v[k], pad + "\t")}`).join("\n")}\n${pad}</dict>`;
}

/* ---------- Shortcut building blocks ---------- */

type Ref = { Type: "Variable"; VariableName: string } | { Type: "ActionOutput"; OutputName: string; OutputUUID: string };
const variable = (name: string): Ref => ({ Type: "Variable", VariableName: name });
const output = (uuid: string, name: string): Ref => ({ Type: "ActionOutput", OutputName: name, OutputUUID: uuid });

/** Text with nothing in it but one variable. */
const textOf = (ref: Ref): P => ({ Value: { string: "\uFFFC", attachmentsByRange: { "{0, 1}": ref } }, WFSerializationType: "WFTextTokenString" });
const plainText = (s: string): P => ({ Value: { string: s }, WFSerializationType: "WFTextTokenString" });
const attachment = (ref: Ref): P => ({ Value: ref, WFSerializationType: "WFTextTokenAttachment" });

const action = (id: string, params: { [k: string]: P } = {}): P => ({ WFWorkflowActionIdentifier: `is.workflow.actions.${id}`, WFWorkflowActionParameters: params });

const actions: P[] = [];
const add = (a: P) => { actions.push(a); return actions.length - 1; };

function text(value: string) {
  const uuid = randomUUID().toUpperCase();
  const index = add(action("gettext", { UUID: uuid, WFTextActionText: value }));
  return { uuid, index };
}
function setVar(name: string, ref: Ref) {
  add(action("setvariable", { WFVariableName: name, WFInput: attachment(ref) }));
}
function getKey(key: string, from: string) {
  const uuid = randomUUID().toUpperCase();
  add(action("getvalueforkey", { UUID: uuid, WFGetDictionaryValueType: "Value", WFDictionaryKey: key, WFInput: attachment(variable(from)) }));
  return uuid;
}
function ifIs(name: string, value: string, body: () => void) {
  const group = randomUUID().toUpperCase();
  // Newer Shortcuts read the condition from WFConditions (a filter template) and leave "is …" blank without it;
  // the older top-level keys are kept for older versions. The compared text is a token string in both.
  const input: P = { Type: "Variable", Variable: attachment(variable(name)) };
  add(action("conditional", {
    GroupingIdentifier: group,
    WFControlFlowMode: 0,
    WFCondition: 4,
    WFConditionalActionString: plainText(value),
    WFInput: input,
    WFConditions: {
      Value: {
        WFActionParameterFilterPrefix: 1,
        WFActionParameterFilterTemplates: [{ WFCondition: 4, WFConditionalActionString: plainText(value), WFInput: input }],
      },
      WFSerializationType: "WFContentPredicateTableTemplate",
    },
  }));
  body();
  add(action("conditional", { GroupingIdentifier: group, WFControlFlowMode: 2 }));
}
const field = (key: string, value: P): P => ({ WFItemType: 0, WFKey: plainText(key), WFValue: value });

/* ---------- The shortcut ---------- */

const url = text("");
setVar("URL", output(url.uuid, "Text"));
const key = text("");
setVar("Key", output(key.uuid, "Text"));
const blankChoice = text("");
setVar("Choice", output(blankChoice.uuid, "Text"));
const blankValue = text("");
setVar("Value", output(blankValue.uuid, "Text"));

const loop = randomUUID().toUpperCase();
add(action("repeat.count", { GroupingIdentifier: loop, WFControlFlowMode: 0, WFRepeatCount: ROUNDS }));
{
  const req = randomUUID().toUpperCase();
  add(action("downloadurl", {
    UUID: req,
    WFURL: textOf(variable("URL")),
    WFHTTPMethod: "POST",
    WFHTTPBodyType: "JSON",
    ShowHeaders: false,
    WFJSONValues: {
      Value: {
        WFDictionaryFieldValueItems: [
          field("action", plainText("watch")),
          field("key", textOf(variable("Key"))),
          field("choice", textOf(variable("Choice"))),
          field("value", textOf(variable("Value"))),
        ],
      },
      WFSerializationType: "WFDictionaryFieldValue",
    },
  }));
  setVar("Reply", output(req, "Contents of URL"));
  setVar("Kind", output(getKey("kind", "Reply"), "Dictionary Value"));
  setVar("Prompt", output(getKey("prompt", "Reply"), "Dictionary Value"));

  ifIs("Kind", "done", () => {
    add(action("showresult", { Text: textOf(variable("Prompt")) }));
    add(action("exit"));
  });
  ifIs("Kind", "menu", () => {
    const options = getKey("options", "Reply");
    const chosen = randomUUID().toUpperCase();
    add(action("choosefromlist", { UUID: chosen, WFInput: attachment(output(options, "Dictionary Value")), WFChooseFromListActionPrompt: textOf(variable("Prompt")) }));
    setVar("Choice", output(chosen, "Chosen Item"));
    const blank = text("");
    setVar("Value", output(blank.uuid, "Text"));
  });
  ifIs("Kind", "number", () => {
    const def = getKey("default", "Reply");
    const asked = randomUUID().toUpperCase();
    add(action("ask", {
      UUID: asked,
      WFInputType: "Number",
      WFAllowsDecimalNumbers: true,
      WFAllowsNegativeNumbers: false,
      WFAskActionPrompt: textOf(variable("Prompt")),
      WFAskActionDefaultAnswerNumber: textOf(output(def, "Dictionary Value")),
    }));
    setVar("Value", output(asked, "Provided Input"));
    const blank = text("");
    setVar("Choice", output(blank.uuid, "Text"));
  });
}
add(action("repeat.count", { GroupingIdentifier: loop, WFControlFlowMode: 2 }));
add(action("showresult", { Text: plainText("Tap IronPulse again to carry on.") }));

const shortcut: P = {
  WFWorkflowClientVersion: "2607.0.2",
  WFWorkflowMinimumClientVersion: 900,
  WFWorkflowMinimumClientVersionString: "900",
  WFWorkflowIcon: { WFWorkflowIconStartColor: 4292093695, WFWorkflowIconGlyphNumber: 59511 },
  WFWorkflowTypes: ["Watch"],
  WFWorkflowInputContentItemClasses: [],
  WFWorkflowOutputContentItemClasses: [],
  WFWorkflowHasOutputFallback: false,
  WFWorkflowHasShortcutInputVariables: false,
  WFQuickActionSurfaces: [],
  WFWorkflowImportQuestions: [
    { ActionIndex: url.index, Category: "Parameter", DefaultValue: "", ParameterKey: "WFTextActionText", Text: "Your IronPulse script address. In IronPulse: Settings, Watch shortcut, Copy." },
    { ActionIndex: key.index, Category: "Parameter", DefaultValue: "", ParameterKey: "WFTextActionText", Text: "Your shortcut key. In IronPulse: Settings, Watch shortcut, Copy." },
  ],
  WFWorkflowActions: actions,
};

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
${plist(shortcut)}
</plist>
`;

writeFileSync(UNSIGNED, xml);
execFileSync("plutil", ["-lint", UNSIGNED], { stdio: "inherit" });
console.log(`Unsigned shortcut: ${UNSIGNED} (${actions.length} actions)`);

if (process.argv.includes("--sign")) {
  mkdirSync(OUT_DIR, { recursive: true });
  execFileSync("shortcuts", ["sign", "--mode", "anyone", "--input", UNSIGNED, "--output", SIGNED], { stdio: "inherit" });
  console.log(`Signed shortcut: ${SIGNED}`);
}
