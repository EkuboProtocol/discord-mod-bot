/** A reviewed answer and the examples members can select in Discord. */
export interface Guide {
  readonly title: string;
  /** Relative to the public docs root. A section ID can follow the page slug. */
  readonly path: string;
  readonly answer: string;
  readonly questions: readonly [string, string, ...string[]];
  readonly aliases: readonly string[];
}
