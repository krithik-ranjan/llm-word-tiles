import random
import re
from collections import Counter

PUNCT = {".", ",", "!", "?"}
START, END = "<s>", "</s>"

def tokenize(text):
    return re.findall(r"[a-z']+|[.,!?]", text.lower())

def build_vocab(sentences):
    words = sorted({w for s in sentences for w in tokenize(s)})
    return words

class TrigramModel:
    def __init__(self, sentences, vocab, weights=(0.1, 0.2, 0.7)):
        self.vocab = set(vocab)
        self.weights = weights

        # All the possible symbols that can be output
        self.symbols = sorted(self.vocab | PUNCT) + [END]

        # Training sentences
        self.training = [tokenize(s) for s in sentences]

        # Counters for how often each word, pair, and triple occurs
        self.uni = Counter()
        self.bi = Counter()
        self.bi_ctx = Counter() # Each previous word
        self.tri = Counter()
        self.tri_ctx = Counter() # Each 2-word context
        self.total = 0

        for toks in self.training:
            # Each sentence starts with two start markers and one end marker
            seq = [START, START] + toks + [END]
            for i in range(2, len(seq)):
                a, b, w = seq[i - 2], seq[i - 1], seq[i]
                self.uni[w] += 1
                self.total += 1
                self.bi[(b, w)] += 1
                self.bi_ctx[b] += 1
                self.tri[(a, b, w)] += 1
                self.tri_ctx[(a, b)] += 1

    def next_dist(self, a, b):
        # Returns a dictionary mapping every symbol to it's probability of coming next,
        # given the last two tokens a, b. Each probability is a weighted mix of three estimates.

        l1, l2, l3 = self.weights
        dist = {}
        for w in self.symbols:
            p1 = self.uni[w] / self.total if self.total else 0.0
            p2 = self.bi[(b, w)] / self.bi_ctx[b] if self.bi_ctx[b] else 0.0
            p3 = self.tri[(a, b, w)] / self.tri_ctx[(a, b)] if self.tri_ctx[(a, b)] else 0.0
            dist[w] = l1 * p1 + l2 * p2 + l3 * p3

        # Normalize. Unknown words get 0 mass so it's uniform.
        z = sum(dist.values())
        if z == 0:
            return {w: 1 / len(self.symbols) for w in self.symbols}

        return {w: p / z for w, p in dist.items()}

    def generate(self, temp=0.1, max_len=5, avoid_copy=False, tries=20):
        # Sample a sentence word by word.
        #
        # temp: below 1 favor likely words (more copying), above 1 flattens the distribution
        # max_len: stop after this many words if no end marker
        # avoid_copy: resample when the output matches a training sentence
        # tries: how many resampling attempts to make when avoiding copies
        out = []
        for _ in range(tries):
            a, b, out = START, START, []
            while len(out) < max_len:
                dist = self.next_dist(a, b)
                words = list(dist)

                # DEBUG: Print all words above 10% probability
                for nw, p in dist.items():
                    if p > 0.01:
                        print(f'{nw}: {p:.4f}', end=' | ')

                weights = [p ** (1.0 / temp) for p in dist.values()]
                w = random.choices(words, weights=weights)[0]
                if w == END:
                    break
                out.append(w)
                print(f'--> {w}')
                a, b = b, w

            is_copy = out in self.training
            if not avoid_copy or not is_copy:
                return " ".join(out), is_copy

        # Every attempt was copy
        return " ".join(out), True

if __name__ == "__main__":
    sentences = [
            "The cat sat on the mat.",
            "The dog ran in the park.",
            "A bird sang in the tree.",
            "The girl ran to the park.",
            "The boy sat under the tree.",
            "The cat saw a bird.",
            "The dog saw a cat.",
            "The girl has a red ball.",
            "The boy has a blue ball.",
            "The dog chased the ball.",
            "The cat chased the bird.",
            "A small bird sat on the house.",
            "The girl sang a happy song.",
            "The boy sang a loud song.",
            "The dog slept in the house.",
            "The cat slept on the mat.",
            "The bird flew over the river.",
            "The girl walked by the river.",
            "The boy walked to the house.",
            "The happy dog ran to the girl.",
            "Where is the red ball?",
            "Look at the big tree.",
            "The sun is warm today.",
            "Did the girl find her hat?",
            "The boy will swim in the river tomorrow.",
            "My dog and my cat are friends.",
            "The bird did not eat the bread.",
            "Please bring the blue ball here.",
            "Can the small dog climb the tree?",
            "The old man walks his dog every morning.",
            "The girl was tired, so she went to bed.",
            "We played games until the sun went down.",
            "Who put the hat on the chair?",
            "The cat is sleeping under the table.",
            "Run fast, or the bird will fly away.",
            "The river was cold, but the boy swam anyway.",
            "She gave the bread to the old man.",
            "There is a bird on the roof.",
            "Did you see the cat in the house?",
            "Close the door before the dog gets out.",
        ]
    vocab = build_vocab(sentences)
    print(len(vocab))
    model = TrigramModel(sentences, vocab)

    print(model.generate(temp=1.2, max_len=15, avoid_copy=True))
