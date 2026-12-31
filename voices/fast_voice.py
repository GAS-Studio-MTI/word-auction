"""MLX execution for the Supertonic 3 vector estimator and audio decoder."""

import mlx.core as mx
import numpy as np
import onnx
from render_local import RATE

dtype = mx.float16


def const(v):
    arr = onnx.numpy_helper.to_array(v)
    return mx.array(arr, dtype=dtype) if arr.dtype.kind == "f" else arr


def run(op, d, inp):
    x, *xs = inp
    api = mx if isinstance(x, mx.array) else np
    y = xs[0] if xs else None
    axis = d.get("axis", 0)
    if op == "Conv":
        k = y.shape[2]
        a = x.swapaxes(1, 2)
        if k == 1:
            out = a @ y[:, :, 0].T
        elif d["group"] == 1:
            out = mx.conv1d(a, y.swapaxes(1, 2))
        else:
            step = d["dilations"][0]
            width = a.shape[1] - step * (k - 1)
            out = a[:, :width, :] * y[:, 0, 0]
            for i in range(1, k):
                out = out + a[:, i * step : i * step + width, :] * y[:, 0, i]
        if len(xs) > 1:
            out = out + xs[1]
        return out.swapaxes(1, 2)
    if op == "Mul":
        return x * y
    if op == "Div":
        return x / y if api is mx or x.dtype.kind == "f" else x // y
    if op == "Add":
        return x + y
    if op == "Sub":
        return x - y
    if op == "Transpose":
        return x.transpose(tuple(d["perm"]))
    if op == "Shape":
        return np.array(x.shape, dtype=np.int64)
    if op == "Equal":
        return x == y
    if op == "Gather":
        return api.take(x, y, axis=axis)
    if op == "Expand":
        return api.broadcast_to(x, np.broadcast_shapes(x.shape, tuple(y.tolist())))
    if op == "Concat":
        return api.concatenate(inp, axis=axis)
    if op == "Squeeze":
        return api.squeeze(x, axis=tuple(y.tolist()))
    if op == "Unsqueeze":
        return api.expand_dims(x, tuple(y.tolist()))
    if op == "Reshape":
        return x.reshape(tuple(y.tolist()))
    if op == "Where":
        return api.where(*inp)
    if op == "Cast":
        if d["to"] == 1:
            return mx.array(x, dtype=dtype)
        if d["to"] == 7:
            return np.asarray(x, dtype=np.int64)
        if d["to"] == 9:
            return x.astype(mx.bool_)
    if op == "Tile":
        return api.tile(x, tuple(y.tolist()))
    if op == "Slice":
        ss = [slice(None)] * x.ndim
        for i, ax in enumerate(xs[2].tolist()):
            start, end = int(y[i]), int(xs[1][i])
            st = int(xs[3][i]) if len(xs) > 3 else 1
            ss[ax] = slice(
                start if abs(start) < 2**31 else None, end if abs(end) < 2**31 else None, st
            )
        return x[tuple(ss)]
    if op == "Split":
        return api.split(x, np.cumsum(y).tolist()[:-1], axis=axis)
    if op == "ConstantOfShape":
        v = (
            onnx.numpy_helper.to_array(d["value"])
            if "value" in d
            else np.zeros((1,), dtype="float32")
        )
        return (
            mx.full(tuple(x.tolist()), float(v[0]), dtype=dtype)
            if v.dtype.kind == "f"
            else np.full(tuple(x.tolist()), v[0])
        )
    if op == "MatMul":
        return x @ y
    if op == "Reciprocal":
        return 1 / x
    if op == "Erf":
        return mx.erf(x)
    if op == "Tanh":
        return mx.tanh(x)
    if op == "Cos":
        return mx.cos(x)
    if op == "Sin":
        return mx.sin(x)
    if op == "Softplus":
        return mx.logaddexp(x, 0.0)
    if op == "Softmax":
        return mx.softmax(x, axis=axis, precise=True)
    if op == "Gemm":
        return (x.T if d.get("transA") else x) @ (y.T if d.get("transB") else y) + xs[1]
    if op == "ReduceSum":
        return api.sum(x, axis=tuple(y.tolist()), keepdims=bool(d.get("keepdims", 1)))
    if op == "LayerNormalization":
        return mx.fast.layer_norm(x, y, xs[1], d["epsilon"])
    if op == "Pad":
        assert d["mode"] == b"edge" and len(y) == 6 and not any(y[[0, 1, 3, 4]])
        return mx.pad(x, [(0, 0), (0, 0), (int(y[2]), int(y[5]))], mode="edge")
    if op == "PRelu":
        return mx.where(x >= 0, x, x * y)
    if op == "BatchNormalization":
        w, b, m, v = [t.reshape(1, -1, 1) for t in xs]
        return (x - m) * mx.rsqrt(v + d.get("epsilon", 1e-5)) * w + b
    raise ValueError((op, d))


class Graph:
    def __init__(self, file):
        g = onnx.load(file).graph
        self.initial = {n.name: const(n) for n in g.initializer}
        self.nodes = []
        for n in g.node:
            d = {i.name: onnx.helper.get_attribute_value(i) for i in n.attribute}
            if n.op_type == "Constant":
                self.initial[n.output[0]] = const(d["value"])
            else:
                self.nodes.append((n.op_type, d, list(n.input), list(n.output)))
        self.output = g.output[0].name
        mx.eval([x for x in self.initial.values() if isinstance(x, mx.array)])

    def __call__(self, **inputs):
        data = self.initial.copy()
        for name, x in inputs.items():
            data[name] = mx.array(x, dtype=dtype)
        for op, d, params, outs in self.nodes:
            inp = [data[p] for p in params]
            try:
                r = run(op, d, inp)
            except Exception:
                print("failed", op, d, params, [(type(i).__name__, i.shape, i.dtype) for i in inp])
                raise
            if op == "Split":
                data.update(zip(outs, r))
            else:
                data[outs[0]] = r
        return data[self.output]


def synthesize(speaker, model, pending, steps, speed, batch):
    """Batch identical text and latent lengths so no word gets padding."""
    from collections import defaultdict

    mx.set_cache_limit(512 * 1024**2)
    vec = Graph(model / "onnx/vector_estimator.onnx")
    voc = Graph(model / "onnx/vocoder.onnx")
    sizes = defaultdict(list)
    for key, text in pending.items():
        tagged = f"<en>{text}.</en>"
        ids = [speaker.index[ord(c)] for c in tagged]
        if min(ids) < 0:
            raise ValueError(key)
        sizes[len(ids)].append((key, ids))

    def run(rows, length):
        n = len(rows)
        ids = np.array([v for k, v in rows], np.int64)
        mask = np.ones((n, 1, ids.shape[1]), np.float32)
        style = np.repeat(speaker.ttl, n, axis=0)
        emb = speaker.run("text_encoder", text_ids=ids, text_mask=mask, style_ttl=style)
        noise = np.random.RandomState(42).randn(1, speaker.channels, length).astype(np.float32)
        lat = mx.array(np.repeat(noise, n, axis=0), dtype=dtype)
        inputs = {
            "text_emb": emb,
            "style_ttl": style,
            "text_mask": mask,
            "latent_mask": np.ones((n, 1, length), np.float32),
            "total_step": np.full((n,), steps, np.float32),
        }
        for step in range(steps):
            lat = vec(noisy_latent=lat, current_step=np.full((n,), step, np.float32), **inputs)
            mx.async_eval(lat)
        wav = voc(latent=lat)
        return [(r[0], w) for r, w in zip(rows, np.array(wav, dtype=np.float32))]

    for ts, items in sorted(sizes.items(), key=lambda x: -len(x[1])):
        lengths = defaultdict(list)
        for off in range(0, len(items), 64):
            rows = items[off : off + 64]
            n = len(rows)
            ids = np.array([v for k, v in rows], np.int64)
            mask = np.ones((n, 1, ts), np.float32)
            dur = (
                speaker.run(
                    "duration_predictor",
                    text_ids=ids,
                    text_mask=mask,
                    style_dp=np.repeat(speaker.dp, n, axis=0),
                )
                / speed
            )
            for row, length in zip(rows, np.ceil(dur * RATE / speaker.hop).astype(int)):
                lengths[int(length)].append(row)
        for length, rows in sorted(lengths.items(), key=lambda x: -len(x[1])):
            for off in range(0, len(rows), batch):
                yield run(rows[off : off + batch], length)
