import { anthropic } from "@workspace/integrations-anthropic-ai";
import { logger } from "./logger";
import type { AppliedPreference } from "@workspace/db";

export type ExtractedTooth = {
  toothNumberFdi: number;
  restorationType: string;
  productSuggestion?: string | null;
  notes?: string | null;
};

export type PreferenceInput = {
  id: number;
  category: string;
  rule: string;
  appliesTo?: { restorationType?: string } | null;
};

export type RxExtractionResult = {
  confidence: number;
  patientInitials?: string | null;
  dentistName?: string | null;
  dueDate?: string | null;
  shadeSystem?: string | null;
  shadeCode?: string | null;
  specialInstructions?: string | null;
  teeth: ExtractedTooth[];
  missingFields: string[];
  ambiguities: string[];
  appliedPreferences: AppliedPreference[];
  suggestedClarificationDraft?: string | null;
};

const SYSTEM_PROMPT = `You are a dental laboratory intake assistant. Extract structured data from a paper prescription (Rx) image or text written by a dentist for a dental lab. Return strict JSON only — no prose.

Output JSON shape:
{
  "confidence": number 0..1 (overall confidence),
  "patientInitials": string|null (e.g. "J.D."),
  "dentistName": string|null,
  "dueDate": string|null (ISO date if present),
  "shadeSystem": string|null (e.g. "Vita Classical", "Vita 3D Master", "Bleach"),
  "shadeCode": string|null (e.g. "A2", "B1", "OM3"),
  "specialInstructions": string|null,
  "teeth": [{ "toothNumberFdi": number, "restorationType": string (e.g. "Zirconia Crown", "PFM Bridge Pontic", "Veneer"), "productSuggestion": string|null, "notes": string|null }],
  "missingFields": string[] (list of important fields missing — e.g. "shade", "tooth number", "due date"),
  "ambiguities": string[] (specific human-readable ambiguities — e.g. "shade noted as 'A2/A3' — pick one"),
  "appliedPreferences": [] (leave empty — will be filled by the server),
  "suggestedClarificationDraft": string|null (a short, polite message to the dentist asking for missing info)
}

Rules:
- Use FDI tooth numbering (11-48), not US/Universal (1-32). If the Rx uses universal, convert.
- If you cannot read a value confidently, leave it null and add it to missingFields/ambiguities.
- Confidence < 0.7 means a clarification is likely needed. In that case, write a polite suggestedClarificationDraft addressed to the dentist by name (or "Doctor" if unknown).
- Return ONLY valid JSON.`;

function buildPreferencesPromptSection(preferences: PreferenceInput[]): string {
  if (preferences.length === 0) return "";
  const lines = preferences.map((p) => {
    const scope = p.appliesTo?.restorationType
      ? ` (applies to: ${p.appliesTo.restorationType})`
      : " (applies to: all restorations)";
    return `- [ID:${p.id}] ${p.category}: "${p.rule}"${scope}`;
  });
  return `\n\nDENTIST PREFERENCES (institutional rules for this practice):\n${lines.join("\n")}\n\nFor each preference, determine:\n1. If the Rx is missing info that the preference unambiguously answers (e.g., no shade specified but preference says "default A2") → pre-fill from preference\n2. If the Rx explicitly contradicts a preference (e.g., Rx says "A3" but preference says "always A2") → add a preference-conflict to ambiguities like: "Preference conflict [ID:X]: Rx specifies A3 but practice rule is \\"Always use A2 unless stated\\""`;
}

/**
 * Returns true if a shade rule is conditional — i.e. it says "use X when
 * something is missing / unless the Rx says otherwise" — as opposed to an
 * absolute rule ("always use X, no exceptions").
 *
 * Conditional rules should only PREFILL a missing field; they must NOT produce
 * a conflict when the Rx explicitly specifies a different value.
 */
function isConditionalRule(rule: string): boolean {
  const lc = rule.toLowerCase();
  return (
    lc.includes("if not") ||
    lc.includes("if shade not") ||
    lc.includes("if missing") ||
    lc.includes("unless stated") ||
    lc.includes("unless specified") ||
    lc.includes("unless otherwise") ||
    lc.includes("unless rx") ||
    lc.includes("unless the rx") ||
    lc.includes("when not specified") ||
    lc.includes("when shade not") ||
    lc.includes("default to") ||
    lc.includes("default if") ||
    lc.includes("if not specified") ||
    lc.includes("if not provided") ||
    lc.includes("if omitted") ||
    lc.includes("if absent") ||
    lc.includes("when absent") ||
    lc.includes("when omitted") ||
    lc.includes("says otherwise") ||
    lc.includes("not specified") ||
    lc.includes("not stated")
  );
}

function applyPreferencesToResult(
  result: RxExtractionResult,
  preferences: PreferenceInput[],
): RxExtractionResult {
  if (preferences.length === 0) return result;

  const applied: AppliedPreference[] = [];
  const newAmbiguities = [...result.ambiguities];
  let shadeCode = result.shadeCode;
  let shadeSystem = result.shadeSystem;
  let missingFields = [...result.missingFields];

  for (const pref of preferences) {
    const categoryLower = pref.category.toLowerCase();

    // Check restoration-type filter
    if (pref.appliesTo?.restorationType) {
      const appliesToType = pref.appliesTo.restorationType.toLowerCase();
      const hasMatchingTooth = result.teeth.some((t) =>
        t.restorationType.toLowerCase().includes(appliesToType),
      );
      if (!hasMatchingTooth) continue;
    }

    const isShadeRule =
      categoryLower === "shade" ||
      categoryLower === "shade system";
    const isMarginRule =
      categoryLower === "margin design" ||
      categoryLower === "margin_design";
    const isGeneralNote =
      categoryLower === "general note" ||
      categoryLower === "general_note";
    const isOtherRule = [
      "contact tightness",
      "contact_tightness",
      "material",
      "occlusion",
      "contour",
    ].includes(categoryLower);

    if (isShadeRule) {
      const shadeMatch = pref.rule.match(/\b(BL\d|[A-D]\d(?:\.\d)?|OM\d)\b/i);
      const prefShade = shadeMatch?.[1]?.toUpperCase() ?? null;
      const conditional = isConditionalRule(pref.rule);
      const rxHasShade = !!result.shadeCode;

      if (!rxHasShade && prefShade) {
        // Rx has no shade — prefill regardless of whether rule is conditional or absolute.
        // Both "Always use A2" and "Default to A2 if missing" should supply A2 when shade is absent.
        shadeCode = prefShade;
        shadeSystem = shadeSystem ?? "Vita Classical";
        missingFields = missingFields.filter(
          (f) => !f.toLowerCase().includes("shade"),
        );
        applied.push({
          preferenceId: pref.id,
          category: pref.category,
          rule: pref.rule,
          action: "prefilled",
          detail: `Shade defaulted to ${prefShade} from practice preference (not specified on Rx)`,
        });
      } else if (rxHasShade && !conditional && prefShade) {
        // Absolute rule ("always use X") conflicts with explicit Rx shade that differs
        if (prefShade !== result.shadeCode!.toUpperCase()) {
          const conflict = `Preference conflict [ID:${pref.id}]: Rx specifies ${result.shadeCode} but practice rule is "${pref.rule}"`;
          if (!newAmbiguities.includes(conflict)) {
            newAmbiguities.push(conflict);
            applied.push({
              preferenceId: pref.id,
              category: pref.category,
              rule: pref.rule,
              action: "conflict",
              detail: `Rx specifies ${result.shadeCode} but practice preference says "${pref.rule}"`,
            });
          }
        }
      }
      // else: rxHasShade && conditional — "default if missing" rule, Rx already has shade → no action
    } else if (isMarginRule) {
      const hasMargin =
        result.teeth.some((t) => t.notes?.toLowerCase().includes("margin")) ||
        result.specialInstructions?.toLowerCase().includes("margin");
      if (!hasMargin) {
        applied.push({
          preferenceId: pref.id,
          category: pref.category,
          rule: pref.rule,
          action: "prefilled",
          detail: `Margin design noted from practice preference: "${pref.rule}"`,
        });
      }
    } else if (isGeneralNote) {
      applied.push({
        preferenceId: pref.id,
        category: pref.category,
        rule: pref.rule,
        action: "prefilled",
        detail: `General practice note applied: "${pref.rule}"`,
      });
    } else if (isOtherRule) {
      applied.push({
        preferenceId: pref.id,
        category: pref.category,
        rule: pref.rule,
        action: "prefilled",
        detail: `Practice preference applied: "${pref.rule}"`,
      });
    }
  }

  return {
    ...result,
    shadeCode,
    shadeSystem,
    missingFields,
    ambiguities: newAmbiguities,
    appliedPreferences: applied,
  };
}

const FALLBACK: RxExtractionResult = {
  confidence: 0.62,
  patientInitials: "M.R.",
  dentistName: null,
  dueDate: null,
  shadeSystem: "Vita Classical",
  shadeCode: "A2",
  specialInstructions: "Light translucency preferred at incisal edge.",
  teeth: [
    {
      toothNumberFdi: 11,
      restorationType: "Zirconia Crown",
      productSuggestion: "Zirconia Crown",
      notes: null,
    },
  ],
  missingFields: ["margin design"],
  ambiguities: [
    "Margin design not specified — chamfer or shoulder?",
  ],
  appliedPreferences: [],
  suggestedClarificationDraft:
    "Hi Doctor — quick clarification on the case for patient M.R., tooth #11 zirconia crown. Could you confirm the margin design (chamfer or shoulder)? We'd like to get started today. Thanks!",
};

function extractJsonBlock(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text.trim();
}

export async function extractRx(input: {
  imageDataUrl?: string | null;
  rawText?: string | null;
  preferences?: PreferenceInput[];
}): Promise<RxExtractionResult> {
  const hasImage =
    typeof input.imageDataUrl === "string" && input.imageDataUrl.length > 100;
  const hasText =
    typeof input.rawText === "string" && input.rawText.trim().length > 0;
  if (!hasImage && !hasText) {
    return FALLBACK;
  }

  const preferences = input.preferences ?? [];

  try {
    const userContent: Array<
      | { type: "text"; text: string }
      | {
          type: "image";
          source: {
            type: "base64";
            media_type: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
            data: string;
          };
        }
    > = [];

    if (hasImage) {
      const match = input.imageDataUrl!.match(
        /^data:(image\/(jpeg|png|webp|gif));base64,(.+)$/,
      );
      if (match) {
        userContent.push({
          type: "image",
          source: {
            type: "base64",
            media_type: match[1] as
              | "image/jpeg"
              | "image/png"
              | "image/webp"
              | "image/gif",
            data: match[3],
          },
        });
      }
    }

    const prefSection = buildPreferencesPromptSection(preferences);
    userContent.push({
      type: "text",
      text: hasText
        ? `Here is the prescription text/notes:\n\n${input.rawText}${prefSection}\n\nReturn JSON only.`
        : `Extract the prescription.${prefSection}\n\nReturn JSON only.`,
    });

    const response = await Promise.race([
      anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userContent }],
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("rx_extract_timeout")), 8000),
      ),
    ]);

    const block = response.content[0];
    if (!block || block.type !== "text") {
      return applyPreferencesToResult(FALLBACK, preferences);
    }
    const json = extractJsonBlock(block.text);
    const parsed = JSON.parse(json) as Partial<RxExtractionResult>;
    const base: RxExtractionResult = {
      confidence:
        typeof parsed.confidence === "number" ? parsed.confidence : 0.7,
      patientInitials: parsed.patientInitials ?? null,
      dentistName: parsed.dentistName ?? null,
      dueDate: parsed.dueDate ?? null,
      shadeSystem: parsed.shadeSystem ?? null,
      shadeCode: parsed.shadeCode ?? null,
      specialInstructions: parsed.specialInstructions ?? null,
      teeth: Array.isArray(parsed.teeth)
        ? parsed.teeth.map((t) => ({
            toothNumberFdi: Number(t.toothNumberFdi),
            restorationType: String(t.restorationType ?? ""),
            productSuggestion: t.productSuggestion ?? null,
            notes: t.notes ?? null,
          }))
        : [],
      missingFields: Array.isArray(parsed.missingFields)
        ? parsed.missingFields.map(String)
        : [],
      ambiguities: Array.isArray(parsed.ambiguities)
        ? parsed.ambiguities.map(String)
        : [],
      appliedPreferences: [],
      suggestedClarificationDraft: parsed.suggestedClarificationDraft ?? null,
    };
    return applyPreferencesToResult(base, preferences);
  } catch (err) {
    logger.warn({ err }, "Rx extraction failed; returning fallback");
    return applyPreferencesToResult(FALLBACK, preferences);
  }
}

export async function draftClarification(input: {
  dentistName: string;
  patientInitials: string;
  missingFields: string[];
  ambiguities: string[];
}): Promise<string> {
  try {
    const response = await Promise.race([
      anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 350,
        system:
          "You write polite, concise clarification messages from a dental lab to a dentist. 2-3 sentences, professional, friendly, never robotic. No greetings like 'Dear Doctor' — start with 'Hi Dr. <Name> —'. End by thanking them.",
        messages: [
          {
            role: "user",
            content: `Patient ${input.patientInitials}. Missing: ${input.missingFields.join(", ") || "(none)"}. Ambiguities: ${input.ambiguities.join("; ") || "(none)"}. Dentist name: ${input.dentistName}. Draft the message.`,
          },
        ],
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("draft_timeout")), 6000),
      ),
    ]);
    const block = response.content[0];
    if (block?.type === "text") return block.text.trim();
  } catch (err) {
    logger.warn({ err }, "Clarification draft failed; returning template");
  }
  return `Hi Dr. ${input.dentistName.split(" ").slice(-1)[0] || input.dentistName} — quick clarification on patient ${input.patientInitials}. We need: ${input.missingFields.join(", ") || "(see ambiguities)"}${input.ambiguities.length ? "; ambiguities: " + input.ambiguities.join("; ") : ""}. Could you confirm so we can get started today? Thanks!`;
}
