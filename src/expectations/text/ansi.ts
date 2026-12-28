const ESCAPE = String.fromCodePoint(27);
const ANSI_RE = new RegExp(String.raw`${ESCAPE}\[[0-9;]*m`, 'gu');

/** rule `no-transform-duplicating-tokens`: a golden compares the text, never its colour. */
export function stripAnsiCodes(value: string): string {
    return value.replaceAll(ANSI_RE, '');
}
