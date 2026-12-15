const START = "<s>"
const END = "</s>"

const SEP = "\u0001" // Separator for composite keys
const key = (...parts) => parts.join(SEP)

// Counter helpers
const inc = (map, k) => map.set(k, (map.get(k) ?? 0) + 1)
const count = (map, k) => map.get(k) ?? 0

export function tokenize(text) {
  return text.toLowerCase().match(/[a-z']+|[.,!?]/g) ?? []
}

// Weighted random choice function
function sampleWeighted(items, weights) {
  const total = weights.reduce((s, w) => s + w, 0)
  let r = Math.random() * total
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r < 0) return items[i]
  }
  return items[items.length - 1]
}

function buildVocab(sentences) {
  const vocab = new Set()
  for (const words of Object.values(sentences)) {
    for (const word of words) {
      vocab.add(word.toLowerCase().trim())
    }
  }
  vocab.delete("")
  return vocab
}
function buildVocabFromSentences(sentences) {
  const vocab = new Set()
  for (const sentence of sentences) {
    const words = tokenize(sentence)
    for (const word of words) {
      vocab.add(word.toLowerCase().trim())
    }
  }
  vocab.delete("")
  return vocab
}

export class TrigramModel {
  constructor(sentences, weights = [0.1, 0.2, 0.7]) {
    /*  sentences: ['Sentence 1', 'Sentence 2', ...]]
    *   weights: [unigram, bigram, trigram] adding up to 1
    */
    this.training = sentences
      .map((s) => s.toLowerCase().trim().split(/\s+/).filter(Boolean))
      .filter((toks) => toks.length > 0)

    this.vocab = new Set(this.training.flat())
    this.weights = weights
    this.symbols = [...this.vocab].sort()
    this.symbols.push(END)

    // console.log(this.symbols)

    // Training set
    // this.training = Object.values(sentences)
    //   .map((words) => words.map((w) => w.toLowerCase().trim()))
    //   .filter((toks) => toks.length > 0)
    // this.training = sentences
    console.log("Training tokens:", this.training)
    // console.log("Vocabulary:", this.vocab)
    this.trainingSet = new Set(this.training.map((toks) => toks.join(" ")))
    console.log("Training set:", this.trainingSet)

    // Counts
    this.uni = new Map()
    this.bi = new Map()
    this.biCtx = new Map()
    this.tri = new Map()
    this.triCtx = new Map()
    this.total = 0

    for (const toks of this.training) {
      const seq = [START, START, ...toks, END]
      for (let i = 2; i < seq.length; i++) {
        const a = seq[i - 2];
        const b = seq[i - 1];
        const w = seq[i];
        inc(this.uni, w);
        this.total += 1;
        inc(this.bi, key(b, w));
        inc(this.biCtx, b);
        inc(this.tri, key(a, b, w));
        inc(this.triCtx, key(a, b));
      }
    }
  }

  nextDist(a, b) {
    const [l1, l2, l3] = this.weights
    const dist = new Map()

    for (const w of this.symbols) {
      const p1 = this.total ? count(this.uni, w) / this.total : 0
      const p2 = count(this.biCtx, b)
        ? count(this.bi, key(b, w)) / count(this.biCtx, b)
        : 0
      const p3 = count(this.triCtx, key(a, b))
        ? count(this.tri, key(a, b, w)) / count(this.triCtx, key(a, b))
        : 0
      dist.set(w, l1 * p1 + l2 * p2 + l3 * p3)
    }

    // Normalize
    let z = 0
    for (const p of dist.values()) z += p

    if (z === 0) {
      // Empty dataset
      const u = 1 / this.symbols.length
      return new Map(this.symbols.map((w) => [w, u]))
    }
    for (const [w, p] of dist) dist.set(w, p / z)
    return dist
  }

  generate({ temp = 0.1, maxLen = 10, avoidCopy = false, tries = 20 } = {}) {
    let out = []
    for (let attempt = 0; attempt < tries; attempt++) {
      let a = START
      let b = START
      out = []

      while (out.length < maxLen) {
        const dist = this.nextDist(a, b)
        const words = [...dist.keys()]
        const weights = [...dist.values()].map((p) => p ** (1 / temp))
        const w = sampleWeighted(words, weights)
        if (w === END) break
        out.push(w)
        a = b
        b = w
      }

      const text = out.join(" ")
      const isCopy = this.trainingSet.has(text)
      if (!avoidCopy || !isCopy) {
        return { text: out, isCopy }
      }
    }

    return { text: out, isCopy: true }
  }
}
