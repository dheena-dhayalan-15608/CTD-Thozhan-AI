/* Automatic checks on one answer. They find clear failures; they cannot judge good teaching or good Tamil. */
const outsideCode = s => s.replace(/```[\s\S]*?(```|$)/g, " ").replace(/`[^`]*`/g, " ");

export function check(q, answer) {
  const problems = [];
  if (!answer.trim()) return ["no answer"];
  q.has.forEach(re => { if (!re.test(answer)) problems.push("missing " + re.source.slice(0, 40)); });
  q.not.forEach(re => { if (re.test(answer)) problems.push("should not have " + re.source.slice(0, 40)); });
  const prose = outsideCode(answer), tamil = (prose.match(/[\u0B80-\u0BFF]/g) || []).length, latin = (prose.match(/[A-Za-z]/g) || []).length;
  const share = tamil / (tamil + latin || 1);
  if (q.lang !== "en" && share < 0.4) problems.push("not in Tamil");
  if (q.lang === "en" && q.id !== "ta06" && q.id !== "ca06" && share > 0.2) problems.push("not in English");
  if (/<\/?think>/.test(answer)) problems.push("shows its private reasoning");
  return problems;
}
