import re
import torch
import torch.nn as nn
import torch.nn.functional as F

# Set GPU backend on mac (MPS)
if torch.backends.mps.is_available():
    device = torch.device("mps")
elif torch.cuda.is_available():
    device = torch.device("cuda")
else:
    device = torch.device("cpu")
print(f"Using device: {device}")

torch.manual_seed(13)

SPECIAL = ["<pad>", "<unk>", "<eos>"]

def tokenize(text):
    return re.findall(r"[a-z']+|[.,!?]", text.lower())

def build_vocab(sentences):
    words = sorted({w for s in sentences for w in tokenize(s)})
    itos = SPECIAL + words
    stoi = {w: i for i, w in enumerate(itos)}
    return stoi, itos

def encode_stream(sentences, stoi):
    ids = []
    for s in sentences:
        ids += [stoi[w] for w in tokenize(s)] + [stoi["<eos>"]]
    return torch.tensor(ids, dtype=torch.long, device=device)

class CellularGPT(nn.Module):
    def __init__(self, vocab_size, block_size, n_embd=64, n_head=4, n_layer=2, dropout=0.1):
        super().__init__()
        self.block_size = block_size
        self.tok = nn.Embedding(vocab_size, n_embd)
        self.pos = nn.Embedding(block_size, n_embd)
        layer = nn.TransformerEncoderLayer(
            n_embd, n_head, dim_feedforward=4 * n_embd,
            dropout=dropout, batch_first=True, norm_first=True
        )
        self.blocks = nn.TransformerEncoder(layer, n_layer)
        self.ln = nn.LayerNorm(n_embd)
        self.head = nn.Linear(n_embd, vocab_size)

    def forward(self, idx):
        T = idx.shape[1]
        pos_ids = torch.arange(T, device=idx.device)
        x = self.tok(idx) + self.pos(pos_ids)
        mask = nn.Transformer.generate_square_subsequent_mask(T, device=idx.device)
        x = self.blocks(x, mask=mask, is_causal=True)
        return self.head(self.ln(x))

def get_batch(data, block_size, batch_size):
    ix = torch.randint(len(data) - block_size - 1, (batch_size,), device=data.device)
    x = torch.stack([data[i:i + block_size] for i in ix])
    y = torch.stack([data[i + 1:i + block_size + 1] for i in ix])
    return x, y

def train(model, data, steps=1501, batch_size=32, lr=3e-3):
    model.to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.1)
    model.train()

    for step in range(steps):
        x, y = get_batch(data, model.block_size, batch_size)
        logits = model(x)
        loss = F.cross_entropy(logits.reshape(-1, logits.size(-1)), y.reshape(-1))
        opt.zero_grad()
        loss.backward()
        opt.step()
        if step % 500 == 0:
            print(f"Step {step:5d} loss {loss.item():.3f}")
    return model

@torch.no_grad()
def generate(model, stoi, itos, prompt="", max_new=30, temperature=0.8, top_k=8):
    model.eval()
    ids = [stoi.get(w, stoi["<unk>"]) for w in tokenize(prompt)] or [stoi["<eos>"]]
    for _ in range(max_new):
        ctx = torch.tensor(ids[-model.block_size:], device=device).unsqueeze(0)
        logits = model(ctx)[0, -1] / temperature
        logits[stoi["<pad>"]] = -float("inf")
        logits[stoi["<unk>"]] = -float("inf")

        if top_k:
            v, _ = torch.topk(logits, top_k)
            logits[logits < v[-1]] = -float("inf")
        next_id = torch.multinomial(F.softmax(logits, dim=-1), 1).item()
        if next_id == stoi["<eos>"]:
            break
        ids.append(next_id)
    return " ".join(itos[i] for i in ids)

if __name__ == '__main__':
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
        # "Where is the red ball?",
        # "Look at the big tree.",
        # "The sun is warm today.",
        # "Did the girl find her hat?",
        # "The boy will swim in the river tomorrow.",
        # "My dog and my cat are friends.",
        # "The bird did not eat the bread.",
        # "Please bring the blue ball here.",
        # "Can the small dog climb the tree?",
        # "The old man walks his dog every morning.",
        # "The girl was tired, so she went to bed.",
        # "We played games until the sun went down.",
        # "Who put the hat on the chair?",
        # "The cat is sleeping under the table.",
        # "Run fast, or the bird will fly away.",
        # "The river was cold, but the boy swam anyway.",
        # "She gave the bread to the old man.",
        # "There is a bird on the roof.",
        # "Did you see the cat in the house?",
        # "Close the door before the dog gets out.",
    ]
    stoi, itos = build_vocab(sentences)
    data = encode_stream(sentences, stoi)

    model = CellularGPT(len(itos), block_size=16)
    train(model, data)


    print(generate(model, stoi, itos, prompt="happy", temperature=2))
