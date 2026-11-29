// Keep Markdown whitespace (tab, LF and CR). Other control characters can
// corrupt the Words parser's output when they occur inside generated math.
const controlRanges =
  "\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f-\\u009f";
export const markdownTextPattern = `^[^${controlRanges}]*$`;
const controls = new RegExp(`[${controlRanges}]`, "g");

export function cleanMarkdownText(source: string) {
  return source.replace(controls, " ");
}
