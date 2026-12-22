import { BODY_ABORT_WORDS } from '../Domain/Draft/bodyAbortWords'
import { type Body, bodyFrom } from '../Domain/Draft/bodyFrom'
import { BODY_SAVE_WORDS } from '../Domain/Draft/bodySaveWords'
import type { Draft } from '../Domain/Draft/Draft'
import { type Answers, type Offer, draftFrom } from '../Domain/Draft/draftFrom'
import { paint } from '../Domain/Terminal/paint'
import { syntaxRows } from '../Domain/Draft/syntaxRows'
import type { Reader } from './Ports/Reader'
import type { SnippetFlags } from '../Domain/Launch/SnippetFlags'

const EMPTY = 'empty'

function isBodyEnd(line: string | null): boolean {
  if (line === null) return true
  return BODY_ABORT_WORDS.includes(line.trim()) || BODY_SAVE_WORDS.includes(line.trim())
}

// `diffbro create snippet --interactive`, asked a line at a time, before the
// launch decides whether it is the app or a messenger for one already running.
export class SnippetPromptService {
  public constructor(
    private readonly reader: Reader,
    private readonly offer: Offer
  ) {}

  // Null when the reader abandoned it, cancelled it, or gave an empty body twice.
  public async draft(flags: SnippetFlags): Promise<Draft | null> {
    try {
      // Piped input has seen no prompt, so all of it is the body: read as
      // answers, `cat f.sql | diffbro …` saved the wrong thing.
      if (!this.reader.isTerminal) return await this.pipedDraft(flags)
      const answers = await this.answers(flags)
      return answers === null ? null : await this.typedDraft({ ...answers, tags: flags.tag })
    } finally {
      this.reader.close()
    }
  }

  private async pipedDraft(flags: SnippetFlags): Promise<Draft | null> {
    const content = await this.reader.wholeInput()
    return draftFrom(
      { name: flags.name, syntax: flags.syntax, content, tags: flags.tag },
      this.offer
    )
  }

  // Asked only for what the flags did not already answer.
  private async answers(flags: SnippetFlags): Promise<Answers | null> {
    const { translate } = this.offer
    const name =
      flags.name ?? (await this.question(translate('cliPrompt.name'), this.nameHint(), true))
    if (name === null) return null
    if (flags.syntax !== undefined) return { name, syntax: flags.syntax }
    const syntax = await this.syntaxAnswer()
    return syntax === null ? null : { name, syntax, isNumbered: true }
  }

  // The hint advertises Tab only with a library behind it to complete against.
  private nameHint(): string {
    return this.offer.translate(
      this.reader.hasNames() ? 'cliPrompt.nameHintCompletes' : 'cliPrompt.nameHint'
    )
  }

  // The rows go out before the question: the reader has to see what they are
  // being asked to pick from.
  private async syntaxAnswer(): Promise<string | null> {
    const { syntaxes, translate } = this.offer
    this.reader.show(`${syntaxRows(syntaxes, this.reader.term).join('\n')}\n`)
    return this.question(
      translate('cliPrompt.syntax'),
      translate('cliPrompt.syntaxHint', { n: syntaxes.length })
    )
  }

  private async question(
    label: string,
    hint: string,
    isCompleting = false
  ): Promise<string | null> {
    const { term } = this.reader
    const asked = `${paint('cyan', label, term)} ${paint('dim', hint, term)} ${paint('dim', '>', term)} `
    return this.reader.ask(asked, isCompleting)
  }

  // Twice, then give up: an empty body used to exit and take the name and
  // syntax already typed with it.
  private async typedDraft(answers: Answers): Promise<Draft | null> {
    const first = await this.attempt(answers)
    if (first !== EMPTY) return first
    const complaint = `${this.offer.translate('cliPrompt.nothingTyped')}\n`
    this.reader.show(paint('amber', complaint, this.reader.term))
    const second = await this.attempt(answers)
    return second === EMPTY ? null : second
  }

  private async attempt(answers: Answers): Promise<Draft | typeof EMPTY | null> {
    const body = await this.typedBody()
    if (body.isCancelled) return null
    return draftFrom({ ...answers, content: body.content }, this.offer) ?? EMPTY
  }

  private async typedBody(): Promise<Body> {
    const { translate } = this.offer
    const { term } = this.reader
    const how = translate('cliPrompt.contentHint', {
      save: BODY_SAVE_WORDS.join(' / '),
      discard: BODY_ABORT_WORDS.join(' / ')
    })
    this.reader.show(
      `\n${paint('cyan', translate('cliPrompt.content'), term)} ${paint('dim', how, term)}\n`
    )
    const lines: (string | null)[] = []
    let line: string | null
    do {
      line = await this.reader.ask('')
      lines.push(line)
    } while (!isBodyEnd(line))
    return bodyFrom(lines)
  }
}
