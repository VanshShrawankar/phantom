import type { Finding } from "./run";

export interface MentorAnswer {
  answer: string;
  sources: string[];
  grounded: boolean;
}

export async function askMentor(question: string, runId: string | null): Promise<MentorAnswer> {
  const res = await fetch("/api/mentor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question, run_id: runId }),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export const findingQuestion = (f: Finding) =>
  `Explain the finding "${f.title}" (${f.technique}) in plain English. What is it, and why does it matter?`;

/**
 * Built-in explanations, used when no AI model is running (the backend's
 * offline engine only returns generic text). They describe the type of
 * weakness; specifics always come from the finding's own evidence.
 */
const NOTES: [RegExp, string][] = [
  [
    /sql injection.*(bypass|auth)/i,
    "The login form trusts whatever is typed into it. By typing a small piece of database code instead of an email, an attacker can trick the site into logging them in without a password.",
  ],
  [
    /sql injection/i,
    "The site passes what visitors type straight to its database. An attacker could type database commands instead of normal text, and use them to read, change or delete data they should never see.",
  ],
  [
    /authenticated access|session/i,
    "After getting in, Phantom checked whether the stolen login really works, and it does. An attacker could browse the site as that user and see everything the user can.",
  ],
  [
    /xss|cross-site script/i,
    "The site shows visitors' text back on the page without cleaning it. An attacker could plant code that runs in other people's browsers, for example to steal their login.",
  ],
  [
    /content-security-policy/i,
    "The site doesn't tell browsers which scripts are allowed to run. It isn't a hole by itself, but if an attacker ever sneaks a script onto a page, nothing stops it from running.",
  ],
  [
    /strict-transport-security/i,
    "The site doesn't tell browsers to always use a secure connection. On a shared network such as public Wi-Fi, someone could try to push a visitor onto an unencrypted version.",
  ],
  [
    /x-frame-options/i,
    "Other websites can load this one inside a hidden frame. An attacker could use that to trick people into clicking buttons they can't see.",
  ],
  [
    /missing security header/i,
    "Browsers have built-in protections that a site switches on by sending a short instruction called a header. This one is missing, so that protection may be off.",
  ],
  [
    /robots\.txt/i,
    "This is a normal public file that tells search engines what to skip. It's harmless, though it can hint at pages the owner would rather keep quiet.",
  ],
  [
    /exposed|readable|directory|file/i,
    "Files that look internal can be opened by anyone who knows the address. They may reveal private information, or clues that make a bigger attack easier.",
  ],
];

export const builtInNote = (f: Finding): string | null =>
  NOTES.find(([re]) => re.test(f.title))?.[1] ?? null;
