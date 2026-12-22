// The trainer's eight exercises as movement: key poses for each move, and the
// maths that turns the time into a full pose. Nothing here draws; see
// trainer3d.js. Lengths are metres and angles radians. The floor is y = 0,
// the trainer faces +z, and +x is the trainer's left.
//
// A key pose holds: P hips, hp / cp / look how far the hips, chest and head
// lean forward, h the two hands, f the two feet as [x, y, z, foot pitch, toe
// pitch], and kn how far the knees point out. A list of keys is
// [part of the rep from 0 to 1, pose].

export const CLIP_SECONDS = 10; // every move repeats a whole number of times in this

export function createMoves(THREE, model) {
  const T = THREE,
    V = (x, y, z) => new T.Vector3(x, y, z),
    Q = () => new T.Quaternion(),
    LEN = CLIP_SECONDS;
  // Each bone's place in the list, where it starts (h) and where it ends (t).
  const B = {};
  model.bones.forEach((b, i) => {
    B[b.n] = { i, h: V(...b.h), t: V(...b.t) };
  });
  const rest = (n) => B[n].h,
    sub = (a, b) => a.clone().sub(b),
    rx = (p, y = 0, r = 0) => Q().setFromEuler(new T.Euler(p, y, r, "YXZ"));
  const hipMid = rest("upperleg01.L").clone().add(rest("upperleg01.R")).multiplyScalar(0.5),
    shMid = rest("upperarm01.L").clone().add(rest("upperarm01.R")).multiplyScalar(0.5);
  const LEG = [
      sub(rest("lowerleg01.L"), rest("upperleg01.L")).length(),
      sub(rest("foot.L"), rest("lowerleg01.L")).length(),
    ],
    ARM = [
      sub(rest("lowerarm01.L"), rest("upperarm01.L")).length(),
      sub(rest("wrist.L"), rest("lowerarm01.L")).length(),
    ],
    LL = LEG[0] + LEG[1],
    AL = ARM[0] + ARM[1];
  const SP = ["root", "spine05", "spine04", "spine03", "spine02", "spine01"],
    SF = [0, 0.12, 0.34, 0.62, 0.88, 1];
  // spine: bends gradually from the hip angle to the chest angle
  function spine(P, qh, qc) {
    const o = {};
    let p = P.clone().add(sub(rest("root"), hipMid).applyQuaternion(qh)),
      q = qh;
    SP.forEach((n, i) => {
      if (i) p.add(sub(rest(n), rest(SP[i - 1])).applyQuaternion(q));
      q = qh.clone().slerp(qc, SF[i]);
      o[n] = [p.clone(), q];
    });
    o.top = p.clone().add(sub(shMid, rest("spine01")).applyQuaternion(qc));
    return o;
  }
  const top = (P, hp, cp) => spine(V(...P), rx(hp), rx(cp)).top;
  // put the hips where they must be for the shoulders to reach a chosen point
  const under = (S, hp, cp) => {
    const t = top([0, 0, 0], hp, cp);
    return [0, S[0] - t.y, S[1] - t.z];
  };
  const AY = rest("foot.L").y,
    ball = sub(rest("toe1-1.L"), rest("foot.L")),
    BH = rest("toe1-1.L").y;
  const tip = (th) => BH - (ball.y * Math.cos(th) - ball.z * Math.sin(th)); // ankle height when up on the toes
  const back = (P, y, r = 0.997) => P[2] - Math.sqrt(Math.max(0, (LL * r) ** 2 - (P[1] - y) ** 2)); // ankle z for a straight leg
  const WY = 0.052;
  const F = (x, z, o = {}) => [
    [-x, o.y ?? AY, z, o.p || 0, o.t || 0],
    [x, o.y ?? AY, z, o.p || 0, o.t || 0],
  ];
  // hands: {p:[x,y,z], c:1 = measured from the chest, d finger direction, n back-of-hand direction, k curl}
  const two = (h) => [
    {
      ...h,
      p: [-h.p[0], h.p[1], h.p[2]],
      d: h.d && [-h.d[0], h.d[1], h.d[2]],
      n: h.n && [-h.n[0], h.n[1], h.n[2]],
    },
    h,
  ];
  const floorHands = (x, z, y = WY) => two({ p: [x, y, z], d: [0.12, 0, 1], n: [0, 1, 0], k: -0.12 });
  const guard = two({ p: [0.095, 0.03, 0.27], c: 1, d: [-0.25, 1, 0.12], n: [0.55, 0, 0.8], k: 1 }),
    stand = LL + AY - 0.012;
  const jq = { P: [0, 0.52, -0.27], hp: 0.95, cp: 0.62, look: 0.05, h: guard, f: F(0.2, 0), kn: 0.55 },
    j0 = { P: [0, stand, -0.01], hp: 0, cp: 0.06, look: 0, h: guard, f: F(0.17, 0), kn: 0.25 };
  const swing = two({ p: [0.3, -0.44, -0.2], c: 1, k: 0.7 });
  const jsq = [
    [0, j0],
    [0.34, jq],
    [0.42, jq],
    [
      0.55,
      {
        ...j0,
        P: [0, LL + tip(0.8) - 0.02, 0],
        h: swing,
        f: F(0.17, -0.02, { y: tip(0.8), p: 0.8, t: 0.1 }),
      },
    ],
    [0.66, { ...j0, P: [0, LL + 0.3, 0], h: swing, f: F(0.15, -0.03, { y: 0.31, p: 0.9, t: 0.8 }) }],
    [
      0.78,
      {
        ...j0,
        P: [0, LL + tip(0.5) - 0.05, 0],
        hp: 0.12,
        h: swing,
        f: F(0.17, -0.01, { y: tip(0.5), p: 0.5, t: 0.05 }),
      },
    ],
    [0.87, { ...jq, P: [0, 0.7, -0.17], hp: 0.62, cp: 0.4 }],
    [1, j0],
  ];
  const TH = 1.02,
    TY = tip(TH),
    plank = (hz, x, o = {}) => {
      const hp = o.hp ?? 1.25,
        cp = o.cp ?? 1.25,
        P = under([WY + Math.sqrt((AL * 0.985) ** 2 - (x - 0.17) ** 2), hz - 0.01], hp, cp);
      return {
        P,
        hp,
        cp,
        look: o.look ?? 0.95,
        h: floorHands(x, hz),
        f: F(0.1, back(P, TY), { y: TY, p: TH, t: 0.12 }),
        kn: 0.15,
      };
    };
  const p0 = plank(0.5, 0.19);
  const cHi = plank(0.5, 0.19, { hp: 1.42, cp: 1.36 }),
    cMid = plank(0.5, 0.19, { hp: 1.6, cp: 1.44 });
  const reach = (k, z) => Math.min(-0.02, back(k.P, TY)),
    inn = [-0.1, 0.2, cHi.P[2] - 0.06, 0.75, 0.7],
    out = [-0.1, TY, reach(cHi), TH, 0.12];
  const cl = (s) => ({
      ...cHi,
      f: s < 0 ? [inn, [0.1, ...out.slice(1)]] : [out, [0.1, ...inn.slice(1)]],
      kn: 0.45,
    }),
    cm = (s) => ({
      ...cMid,
      f:
        s < 0
          ? [
              [-0.12, 0.27, cMid.P[2] - 0.55, 0.95, 0.7],
              [0.12, 0.25, cMid.P[2] - 0.24, 0.8, 0.7],
            ]
          : [
              [-0.12, 0.25, cMid.P[2] - 0.24, 0.8, 0.7],
              [0.12, 0.27, cMid.P[2] - 0.55, 0.95, 0.7],
            ],
      kn: 0.8,
    });
  const climb = [
    [0, cl(-1)],
    [0.14, cl(-1)],
    [0.32, cm(-1)],
    [0.5, cl(1)],
    [0.64, cl(1)],
    [0.82, cm(1)],
    [1, cl(-1)],
  ];
  const pu = plank(0.5, 0.24),
    dn = (() => {
      const P = under([0.225, 0.53], 1.49, 1.49);
      return { ...pu, P, hp: 1.49, cp: 1.49, look: 1.1, f: pu.f };
    })(),
    push = [
      [0, pu],
      [0.08, pu],
      [0.42, dn],
      [0.5, dn],
      [0.8, pu],
      [1, pu],
    ];
  const flat = (o) => ({
      P: [0, 0.135, 0.1],
      hp: 1.55,
      cp: 1.52,
      look: 1.5,
      kn: 0.05,
      f: F(0.1, 0.1 - LL * 0.995, { y: 0.085, p: 2.85, t: 2.85 }),
      ...o,
    }),
    up = {
      P: [0, 0.13, 0.1],
      hp: 1.55,
      cp: 1.2,
      look: 1.3,
      f: F(0.11, 0.1 - LL * 0.985, { y: 0.24, p: 2.75, t: 2.75 }),
    };
  const over = two({ p: [0.2, 0.66, 0.0], c: 1, d: [0, 1, 0], n: [0.25, 0, -1], k: 0.05 }),
    overLow = two({ p: [0.2, 0.66, 0.05], c: 1, d: [0, 1, 0], n: [0.2, 0, -1], k: 0.05 }),
    ribs = two({
      p: [0.29, -0.02, -0.02],
      c: 1,
      d: [0.05, 1, 0.05],
      n: [0.3, 0, -1],
      k: 0.9,
      e: [0.45, -1, -0.25],
    });
  const sup = [
    [0, flat({ h: overLow })],
    [0.08, flat({ h: overLow })],
    [0.24, flat({ ...up, h: over })],
    [0.46, flat({ ...up, cp: 1.14, h: ribs })],
    [0.6, flat({ ...up, cp: 1.14, h: ribs })],
    [0.78, flat({ ...up, h: over })],
    [0.93, flat({ h: overLow })],
    [1, flat({ h: overLow })],
  ];
  const side = two({ p: [0.17 + AL * 0.97, 0.02, -0.06], c: 1, d: [1, 0, 0], n: [0, 0.2, -1], k: 0.0 }),
    low = two({ p: [0.25, -0.5, -0.09], c: 1, d: [0.05, -1, 0], n: [0.3, 0, -1], k: 0.05 }),
    ov2 = two({ p: [0.3, 0.64, -0.01], c: 1, d: [0.1, 1, 0], n: [0.25, 0, -1], k: 0.05 }),
    ang = { ...up, cp: 1.24, f: F(0.1, 0.1 - LL * 0.995, { y: 0.1, p: 2.85, t: 2.85 }) };
  const angel = [
    [0, flat({ ...ang, h: ov2 })],
    [0.08, flat({ ...ang, h: ov2 })],
    [0.28, flat({ ...ang, h: side })],
    [0.46, flat({ ...ang, cp: 1.18, h: low })],
    [0.56, flat({ ...ang, cp: 1.18, h: low })],
    [0.76, flat({ ...ang, h: side })],
    [1, flat({ ...ang, h: ov2 })],
  ];
  const dh = floorHands(0.22, 0.52),
    dog = (() => {
      const P = under([WY + 0.4, 0.52 - 0.33], 2.0, 2.32);
      return { P, hp: 1.72, cp: 2.32, look: 2.5, h: dh, kn: 0.1 };
    })();
  dog.P = under([WY + 0.4, 0.52 - 0.33], dog.hp, dog.cp);
  const dz = back(dog.P, tip(0.75), 0.99);
  dog.f = F(0.15, dz, { y: tip(0.75), p: 0.75, t: 0.05 });
  const lowP = (() => {
    const P = under([0.23, 0.47], 1.5, 1.5);
    return { P, hp: 1.5, cp: 1.5, look: 1.0, h: dh, kn: 0.1 };
  })();
  lowP.f = F(0.15, dz, { y: TY, p: TH, t: 0.12 });
  const cob = { hp: 1.25, cp: 0.55, look: 0.15, h: dh, kn: 0.1, f: lowP.f };
  cob.P = under([WY + AL * 0.925, 0.4], 1.25, 0.55);
  cob.P[2] = Math.min(cob.P[2], dz + Math.sqrt((LL * 0.995) ** 2 - (cob.P[1] - TY) ** 2));
  const dive = [
    [0, dog],
    [0.1, dog],
    [0.36, lowP],
    [0.42, lowP],
    [0.6, cob],
    [0.7, cob],
    [0.95, dog],
    [1, dog],
  ];
  const eh = floorHands(0.15, 0.36),
    el = (s) => {
      const hp = 1.95,
        cp = 2.75,
        k = { hp, cp, look: 2.9, h: eh, kn: 0.12, roll: s * 0.1, P: [s * -0.03, LL + AY - 0.06, -0.07] };
      k.f =
        s < 0
          ? [
              [-0.12, tip(0.95), 0.03, 0.95, 0.1],
              [0.11, AY, -0.02, 0, 0],
            ]
          : [
              [-0.11, AY, -0.02, 0, 0],
              [0.12, tip(0.95), 0.03, 0.95, 0.1],
            ];
      return k;
    };
  const ele = [
    [0, el(-1)],
    [0.2, el(-1)],
    [0.5, el(1)],
    [0.7, el(1)],
    [1, el(-1)],
  ];
  const frame = (y, z) => {
    const Y = y.clone().normalize(),
      Z = z.clone().addScaledVector(Y, -z.dot(Y)).normalize();
    return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z));
  };
  const turn = (y0, z0, y1, z1) => frame(y1, z1).multiply(frame(y0, z0).invert());
  const ik = (a, b, l1, l2, pole) => {
    const d = sub(b, a),
      n = Math.min(d.length(), (l1 + l2) * 0.9995);
    d.normalize();
    const c = (l1 * l1 - l2 * l2 + n * n) / (2 * n),
      s = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return [
      a
        .clone()
        .addScaledVector(d, c)
        .addScaledVector(s, Math.sqrt(Math.max(0, l1 * l1 - c * c))),
      a.clone().addScaledVector(d, n),
      s,
    ];
  };
  // turn around one axis only, as part of a rotation
  const twist = (q, ax, f) => {
    const d = q.x * ax.x + q.y * ax.y + q.z * ax.z,
      w = Q().set(ax.x * d, ax.y * d, ax.z * d, q.w);
    if (w.length() < 1e-6) return Q();
    w.normalize();
    if (w.w < 0) w.set(-w.x, -w.y, -w.z, -w.w);
    return Q().slerp(w, f);
  };
  const RA = {};
  for (const s of "LR") {
    const S = rest("upperarm01." + s),
      E = rest("lowerarm01." + s),
      W = rest("wrist." + s),
      ln = sub(W, S).normalize(),
      pole = sub(E, S).addScaledVector(ln, -sub(E, S).dot(ln)).normalize(),
      fd = sub(rest("finger3-1." + s), W).normalize(),
      sd = sub(rest("finger5-1." + s), rest("finger2-1." + s)),
      n = fd.clone().cross(sd).normalize();
    if (n.x * (s === "L" ? 1 : -1) < 0) n.negate();
    const seg = (f, m) =>
        sub(
          m < 3 ? rest(`finger${f}-${m + 1}.${s}`) : B[`finger${f}-${m}.${s}`].t,
          rest(`finger${f}-${m}.${s}`),
        ).normalize(),
      pk = sd.clone().addScaledVector(fd, -sd.dot(fd)).normalize(),
      to = (a, x, y, z) =>
        Q().setFromUnitVectors(
          a,
          fd.clone().multiplyScalar(x).addScaledVector(n, -y).addScaledVector(pk, z).normalize(),
        ),
      th = [to(seg(1, 1), 0.75, 0.65, -0.1), to(seg(1, 2), 0.6, 0.6, 0.5), to(seg(1, 3), 0.1, 0.3, 1)],
      al = {};
    for (let f = 2; f <= 5; f++) al[f] = to(seg(f, 1), 1, 0, 0);
    RA[s] = {
      th,
      al,
      S,
      E,
      W,
      pole,
      fd,
      n,
      u: sub(E, S).normalize(),
      f: sub(W, E).normalize(),
      curl: fd.clone().cross(n.clone().negate()).normalize(),
    };
  }
  const mix = (a, b, u) => a + (b - a) * u,
    ma = (a, b, u) => a.map((x, i) => mix(x, b[i], u));
  // Spartan rotation: eight bends, each hand taking the weight by the opposite foot
  const SB = 1.25,
    BENDS = [
      [-1, 1],
      [1, -1],
      [1, -1],
      [-1, 1],
      [1, -1],
      [-1, 1],
      [-1, 1],
      [1, -1],
    ],
    HOLDS = [
      [-1, 0.6, 3],
      [1, 1, 2],
      [1, 4, 7],
      [-1, 5, 6],
    ].map(([h, a, b]) => [h, Math.floor(a) * SB + 0.75, b * SB + 0.75]),
    HOME = {},
    GRIP = 0.085,
    sm = (x) => {
      x = Math.min(1, Math.max(0, x));
      return x * x * x * (x * (x * 6 - 15) + 10);
    };
  for (const s of [-1, 1]) HOME[s] = V(s * 0.36, 0.068, 0.2);
  const FX = 0.58,
    holding = (h, t) => t < LEN && HOLDS.some(([a, b, c]) => a === h && t >= b && t < c);
  const TN = [0.2, 0.35, 0.24, 0.95, 1.25, 0.62];
  function spartan(e, time) {
    const i = Math.min(7, Math.floor(time / SB)),
      u = time / SB - i,
      [hand, side] = BENDS[i],
      d =
        time >= LEN
          ? 0
          : u < 0.6
            ? sm((u - 0.03) / 0.5)
            : 1 - sm((u - 0.67) / 0.5 > 1 ? 1 : (u - 0.67) / 0.33);
    const y0 = AY + Math.sqrt((LL * 0.985) ** 2 - (FX - 0.09) ** 2),
      k = {
        ph: time >= LEN ? 0 : time / LEN,
        P: V(side * TN[0] * d, y0 - TN[1] * d, -0.03 - TN[2] * d),
        kn: 0.75,
        f: [-1, 1].map((s) => [s * FX, AY, 0, 0, 0, s * 0.5]),
      };
    k.qh = rx(TN[3] * d, side * 0.25 * d);
    k.qc = rx(TN[4] * d, side * TN[5] * d);
    k.ql = rx((TN[4] - 0.25) * d, side * 0.6 * d);
    k.sp = spine(k.P, k.qh, k.qc);
    k.h = [-1, 1].map((s, j) => {
      const R = RA[j ? "L" : "R"],
        has = holding(s, time),
        m = s === hand ? d : 0,
        w = (x, y, z) => V(x, y, z).applyQuaternion(k.qc),
        S = w(s * 0.18, 0, 0).add(k.sp.top);
      const p = has ? w(s * 0.15, -0.27, 0.27).add(k.sp.top) : S.clone().add(V(s * 0.07, -AL * 0.95, 0.07)),
        q = has
          ? turn(R.fd, R.n, w(-s * 0.25, -0.1, 1), w(s, 0.0, 0.2))
          : turn(R.fd, R.n, V(s * 0.05, -1, 0.1), V(s, 0, 0.15));
      const g = turn(R.fd, R.n, V(0, -1, 0), V(s, 0, 0)),
        gp = HOME[side].clone().add(V(s * 0.03, GRIP, 0));
      p.lerp(gp, m);
      q.slerp(g, m);
      const cl = has ? 0.85 : 0.25 + 0.6 * sm((m - 0.8) / 0.2);
      return { p, qa: q, qb: q, u: 0, k: cl, e: V(s * 0.6, -0.5, -0.6) };
    });
    return k;
  }
  // The pose of one move at a time. e is { keys, seconds }: seconds is one rep.
  function sample(e, time) {
    if (!e.keys) return spartan(e, time);
    const ph = time >= LEN ? 0 : (time / e.seconds) % 1;
    let i = 0;
    while (ph >= e.keys[i + 1][0]) i++;
    const [a, ka] = e.keys[i],
      [b, kb] = e.keys[i + 1];
    let u = (ph - a) / (b - a);
    u = u * u * (3 - 2 * u);
    const n = (x, d = 0) => mix(ka[x] ?? d, kb[x] ?? d, u);
    const k = {
        ph,
        P: V(...ma(ka.P, kb.P, u)),
        f: [0, 1].map((j) => ma(ka.f[j], kb.f[j], u)),
        kn: n("kn", 0.2),
      },
      roll = n("roll");
    k.qh = rx(n("hp"), 0, roll);
    k.qc = rx(n("cp"), 0, -roll * 0.3);
    k.ql = rx(n("look"));
    k.sp = spine(k.P, k.qh, k.qc);
    const world = (h) => {
      const c = h.c;
      return {
        p: c
          ? V(...h.p)
              .applyQuaternion(k.qc)
              .add(k.sp.top)
          : V(...h.p),
        d: h.d && (c ? V(...h.d).applyQuaternion(k.qc) : V(...h.d)),
        n: h.n && (c ? V(...h.n).applyQuaternion(k.qc) : V(...h.n)),
        k: h.k || 0,
        e: h.e ? V(...h.e) : null,
      };
    };
    k.h = [0, 1].map((j) => {
      const x = world(ka.h[j]),
        y = world(kb.h[j]),
        s = j ? 1 : -1,
        de = V(0.55, -0.6, -0.7),
        ex = (h) => {
          const v = (h.e || de).clone();
          v.x = Math.abs(v.x) * s;
          return v;
        };
      const A = ka.h[j],
        Bh = kb.h[j];
      let p;
      if (A.c && Bh.c) {
        const S = V(s * 0.17, 0, 0),
          a1 = V(...A.p).sub(S),
          b1 = V(...Bh.p).sub(S),
          l = mix(a1.length(), b1.length(), u);
        p = a1
          .normalize()
          .lerp(b1.normalize(), u)
          .normalize()
          .multiplyScalar(l)
          .add(S)
          .applyQuaternion(k.qc)
          .add(k.sp.top);
      } else p = x.p.lerp(y.p, u);
      const q = (h) => (h.d ? turn(RA[j ? "L" : "R"].fd, RA[j ? "L" : "R"].n, h.d, h.n) : null),
        qa = q(x),
        qb = q(y);
      return { p, qa, qb, u, k: mix(x.k, y.k, u), e: ex(x).lerp(ex(y), u) };
    });
    return k;
  }

  const KEYS = {
    "jump-squat": jsq,
    "mountain-climbers": climb,
    "push-ups": push,
    "superman-pulls": sup,
    "snow-angels": angel,
    "dive-bombers": dive,
    "elephant-walk": ele,
    "spartan-rotation": null,
  };
  return {
    KEYS,
    B,
    SP,
    LEG,
    ARM,
    RA,
    GRIP,
    HOME,
    hipMid,
    V,
    Q,
    rest,
    sub,
    rx,
    ik,
    turn,
    twist,
    sample,
    holding,
  };
}
