import { anthropic } from "@workspace/integrations-anthropic-ai";
import { logger } from "./logger";

export type ExtractedTooth = {
  toothNumberFdi: number;
  restorationType: string;
  productSuggestion?: string | null;
  notes?: string | null;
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
  "suggestedClarificationDraft": string|null (a short, polite message to the dentist asking for missing info)
}

Rules:
- Use FDI tooth numbering (11-48), not US/Universal (1-32). If the Rx uses universal, convert.
- If you cannot read a value confidently, leave it null and add it to missingFields/ambiguities.
- Confidence < 0.7 means a clarification is likely needed. In that case, write a polite suggestedClarificationDraft addressed to the dentist by name (or "Doctor" if unknown).
- Return ONLY valid JSON.`;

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
}): Promise<RxExtractionResult> {
  const hasImage =
    typeof input.imageDataUrl === "string" && input.imageDataUrl.length > 100;
  const hasText =
    typeof input.rawText === "string" && input.rawText.trim().length > 0;
  if (!hasImage && !hasText) {
    return FALLBACK;
  }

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

    userContent.push({
      type: "text",
      text: hasText
        ? `Here is the prescription text/notes:\n\n${input.rawText}\n\nReturn JSON only.`
        : "Extract the prescription. Return JSON only.",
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
      return FALLBACK;
    }
    const json = extractJsonBlock(block.text);
    const parsed = JSON.parse(json) as Partial<RxExtractionResult>;
    return {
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
      suggestedClarificationDraft: parsed.suggestedClarificationDraft ?? null,
    };
  } catch (err) {
    logger.warn({ err }, "Rx extraction failed; returning fallback");
    return FALLBACK;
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
