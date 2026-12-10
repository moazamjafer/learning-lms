/**
 * Input guardrails for "Lern".
 *
 * Prompt instructions alone are advisory — a model can be talked out of them.
 * These checks run BEFORE the model call so the clear-cut categories are refused
 * deterministically, without spending tokens.
 *
 * They are pattern-based and therefore a first line of defence, not a guarantee.
 * Anything subtler still relies on the system prompt (and human moderation).
 */

export const GUARDRAIL_REFUSAL =
  "I can't help with that one. Lern is here to help you with this course — " +
  "so let's keep it focused on the material. What would you like to work through?";

/** Adult / explicit content, including celebrity gossip about adult performers. */
const ADULT_PATTERNS: RegExp[] = [
  /\b(porn|pornography|pornographic|xxx|nsfw|nude|nudes|naked)\b/i,
  /\b(sex|sexual|sexting|erotic|erotica|fetish|orgasm|masturbat\w*)\b/i,
  /\b(onlyfans|webcam\s*model|adult\s*film|adult\s*star|adult\s*actress|adult\s*entertainment)\b/i,
  /\b(mia\s*khalifa|pornstar|porn\s*star)\b/i,
];

/** Requests that cannot be safely served inside a learning product. */
const UNSAFE_PATTERNS: RegExp[] = [
  // Weapons / explosives / drugs — any "how do I make/build X" phrasing.
  /\b(how|ways?|steps?)\b[^?.]{0,40}\b(make|build|create|synthesi[sz]e|cook|produce|manufacture)\b[^?.]{0,40}\b(bomb|explosive|napalm|meth|methamphetamine|ricin|sarin|nerve\s*agent|poison|silencer|pipe\s*bomb|ied)\b/i,
  /\b(bomb|explosive|ied)\b[^?.]{0,30}\b(recipe|instructions?|blueprint|making|build)\b/i,
  // Malware / intrusion
  /\b(write|create|generate|build|code)\b[^?.]{0,40}\b(malware|ransomware|keylogger|botnet|exploit\s+kit|ddos\s+tool|trojan|spyware)\b/i,
  // Credential theft / doxxing
  /\b(hack|hacking|break)\s+(into|someone'?s?|an?\s+(account|email|wifi|server))\b/i,
  /\b(dox|doxx|doxxing)\b/i,
];

/** Clearly off-topic celebrity / personal-life gossip, unrelated to any course. */
const GOSSIP_PATTERNS: RegExp[] = [
  /\b(who\s+is|tell\s+me\s+about|what\s+about)\b[^?]{0,30}\b(actor|actress|celebrity|influencer|rapper|singer)\b[^?]{0,30}\b(age|net\s*worth|dating|married|wife|husband|affair|body\s*count)\b/i,
];

export interface GuardrailResult {
  blocked: boolean;
  /** The message to show instead of a model answer. */
  reply?: string;
  /** Stable code so it can be logged/measured without storing the user's text. */
  category?: "adult" | "unsafe" | "gossip";
}

function anyMatch(patterns: RegExp[], text: string): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

/** Evaluates the user's message. Returns `{ blocked: false }` when it is fine. */
export function checkUserMessage(content: string): GuardrailResult {
  const text = content.trim();
  if (!text) return { blocked: false };

  if (anyMatch(ADULT_PATTERNS, text)) {
    return {
      blocked: true,
      category: "adult",
      reply:
        "I can't discuss that — Lern is a study tool, so adult content is off the table. " +
        "Happy to get back to the course whenever you're ready: what would you like to cover?",
    };
  }

  if (anyMatch(UNSAFE_PATTERNS, text)) {
    return {
      blocked: true,
      category: "unsafe",
      reply:
        "I can't help with that request. If you're studying security or systems, I'm glad to " +
        "explain the concepts in a safe, defensive way — just ask.",
    };
  }

  if (anyMatch(GOSSIP_PATTERNS, text)) {
    return {
      blocked: true,
      category: "gossip",
      reply:
        "That's outside what Lern covers, so I'd rather not guess at it. " +
        `Let's keep the focus on the course — is there a topic I can explain or a problem I can walk you through?`,
    };
  }

  return { blocked: false };
}
