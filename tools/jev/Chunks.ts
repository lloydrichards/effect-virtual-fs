import { Array as Arr } from "effect"
import ts from "typescript-js"
import type { Question, Review } from "./Review.ts"

const characters = 64_000

const decisions = 400

export interface Chunk {
  readonly first: number
  readonly last: number
  readonly part: number
}

export interface Request extends Review {
  readonly chunk?: Chunk
}

export const oversized = (file: Review) => file.text.length > characters || file.questions.length > decisions

// Prefer the end of a test or declaration over a statement inside its body.
// An enclosing function can itself be larger than the request limit.
function boundaries(file: ts.SourceFile) {
  const depth = new Map<number, number>()

  function visit(node: ts.Node, level: number) {
    if (ts.isStatement(node)) {
      const line = file.getLineAndCharacterOfPosition(node.end).line + 1
      depth.set(line, Math.min(level, depth.get(line) ?? Infinity))
    }

    ts.forEachChild(node, (child) => visit(child, level + 1))
  }

  visit(file, 0)

  return depth
}

function sections(file: Review) {
  const source = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest)
  const starts = source.getLineStarts()
  const depth = boundaries(source)
  const ranges: Array<{ first: number; last: number; text: string }> = []
  let first = 1

  while (first <= starts.length) {
    const start = Arr.getUnsafe(starts, first - 1)
    let last = first - 1
    let cut = last
    let best = Infinity

    for (let line = first; line <= starts.length; line++) {
      const end = starts[line] ?? file.text.length

      if (end - start > characters) break
      last = line
      const level = depth.get(line)

      if (level !== undefined && level <= best && end - start >= characters / 2) {
        best = level
        cut = line
      }
    }

    // A single overlong line cannot be divided without changing column coordinates.
    if (last < first) return []

    if (last < starts.length && best !== Infinity) last = cut

    ranges.push({ first, last, text: file.text.slice(start, starts[last]) })
    first = last + 1
  }

  return ranges
}

function inSection(file: Review, question: Question, first: number, last: number) {
  const { line, ...rest } = question
  const span = question.span

  if (span && (span.last < first || span.first > last)) return []

  // A file observation must never be pinned to a change in some other section.
  if (!span && file.lines) {
    if (file.lines === "all") return [{ ...rest, line: first }]

    for (const changed of file.lines) {
      if (changed >= first && changed <= last) return [{ ...rest, line: changed }]
    }
  }

  return [line !== undefined && line >= first && line <= last ? question : rest]
}

export function requests(file: Review): ReadonlyArray<Request> {
  if (!oversized(file)) return [file]

  const parts = file.text.length > characters
    ? sections(file)
    : [{ first: 1, last: file.text.split(/\r\n|[\n\r\u2028\u2029]/u).length, text: file.text }]

  if (!parts.length) return [file]

  return Arr.flatMap(parts, ({ first, last, text }) => {
    const selected = Arr.flatMap(file.questions, (q) => inSection(file, q, first, last))

    return Arr.map(Arr.chunksOf(selected, decisions), (questions, index) => ({
      ...file,
      text,
      questions,
      chunk: { first, last, part: index + 1 }
    }))
  })
}
