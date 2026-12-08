// Keeps a project's tech stack in step with its GitHub languages without
// clobbering what the author typed by hand.
//
// `autoAdded` remembers which entries came from GitHub. On each sync:
//  - languages GitHub reports that aren't listed yet are added (and remembered as auto),
//  - auto entries GitHub no longer reports are dropped,
//  - entries the author added themselves are never touched.

const norm = (s: string) => s.trim().toLowerCase();

export function mergeTechStack(
  current: string[] | undefined,
  autoAdded: string[] | undefined,
  githubLanguages: string[] | undefined,
  maxSize = 12
): { techStack: string[]; techStackAuto: string[] } {
  const langs = (githubLanguages || []).map((l) => l.trim()).filter(Boolean);
  const langSet = new Set(langs.map(norm));
  const prevAuto = new Set((autoAdded || []).map(norm));

  // Keep manual entries, and auto entries GitHub still reports.
  const kept = (current || []).filter((t) => {
    const n = norm(t);
    return n && (!prevAuto.has(n) || langSet.has(n));
  });

  const keptSet = new Set(kept.map(norm));
  const auto = new Set([...prevAuto].filter((n) => langSet.has(n) && keptSet.has(n)));

  const techStack = [...kept];
  for (const lang of langs) {
    if (techStack.length >= maxSize) break;
    const n = norm(lang);
    if (keptSet.has(n)) continue;
    techStack.push(lang);
    keptSet.add(n);
    auto.add(n);
  }

  const techStackAuto = techStack.filter((t) => auto.has(norm(t)));
  return { techStack, techStackAuto };
}
