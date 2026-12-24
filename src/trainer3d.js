// Draws the 3D trainer. Give it a box on the page, Three.js, the model file
// and the picture addresses; it returns a few controls. The body, hair and
// clothes come from MakeHuman's public-domain model (assets/trainer/README.md).
import { createMoves } from "./trainer-moves.js?v=37";

export function createTrainer(stage, THREE, model, textures) {
  const T = THREE,
    { KEYS, B, SP, LEG, ARM, RA, GRIP, HOME, hipMid, V, Q, rest, sub, rx, ik, turn, twist, sample, holding } =
      createMoves(THREE, model);
  let move = null,
    view = null,
    time = 0,
    angle = 0,
    reach = [],
    part = 0;
  const r = new T.WebGLRenderer({ antialias: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  r.outputEncoding = T.sRGBEncoding;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.02;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  stage.prepend(r.domElement);
  r.domElement.setAttribute("role", "img");
  r.domElement.setAttribute("aria-label", "The 3D trainer doing the exercise");
  let mat;
  const DB = {},
    sc = new T.Scene(),
    cam = new T.PerspectiveCamera(28, 1, 0.1, 30),
    lin = (c) => new T.Color(c).convertSRGBToLinear();
  sc.background = new T.Color(0x8a8f97);
  // soft studio light: three light panels in a dim room, blurred into an environment map
  {
    const e = new T.Scene(),
      box = (w, h, x, y, z, i) => {
        const p = new T.Mesh(
          new T.PlaneGeometry(w, h),
          new T.MeshBasicMaterial({ color: new T.Color(i, i * 0.97, i * 0.93), side: T.DoubleSide }),
        );
        p.position.set(x, y, z);
        p.lookAt(0, 1, 0);
        e.add(p);
      };
    e.add(
      new T.Mesh(
        new T.BoxGeometry(12, 8, 12),
        new T.MeshBasicMaterial({ color: 0x50545b, side: T.BackSide }),
      ),
    );
    box(3, 3, 3.5, 3.4, 3.5, 7);
    box(2, 4, -5, 2, 1, 2.6);
    box(4, 2, 0, 3.8, -4, 4);
    const pm = new T.PMREMGenerator(r);
    sc.environment = pm.fromScene(e, 0.04).texture;
  }
  const key = new T.DirectionalLight(0xfff0e0, 1.75);
  key.position.set(2, 3.8, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 2, bottom: -1.6, near: 1, far: 9 });
  sc.add(key);
  const rim = new T.DirectionalLight(0xd4e2ff, 1.1);
  rim.position.set(-2.5, 2.6, -2.6);
  sc.add(rim);
  {
    const f = new T.Mesh(
      new T.CircleGeometry(9, 64),
      new T.MeshStandardMaterial({ color: lin(0x868b93), roughness: 0.95, envMapIntensity: 0.5 }),
    );
    f.rotation.x = -Math.PI / 2;
    f.position.y = -0.014;
    f.receiveShadow = true;
    sc.add(f);
    sc.fog = new T.Fog(0x8a8f97, 4.6, 8);
    const mt = new T.Mesh(
      new T.BoxGeometry(1.15, 0.012, 2.35),
      new T.MeshStandardMaterial({ color: lin(0x2c3038), roughness: 0.9, envMapIntensity: 0.4 }),
    );
    mt.position.set(0, -0.006, -0.05);
    mt.receiveShadow = true;
    sc.add(mt);
    mat = mt;
  }
  {
    const st = new T.MeshStandardMaterial({ color: lin(0xa7abb2), metalness: 0.9, roughness: 0.35 }),
      rb = new T.MeshStandardMaterial({ color: lin(0x1b1c20), roughness: 0.7 }),
      cy = (r, h, m, z, g, n) => {
        const o = new T.Mesh(new T.CylinderGeometry(r, r, h, n), m);
        o.rotation.x = Math.PI / 2;
        o.position.z = z;
        o.castShadow = o.receiveShadow = true;
        g.add(o);
      };
    for (const s of [-1, 1]) {
      const g = (DB[s] = new T.Group());
      cy(0.014, 0.16, st, 0, g, 20);
      for (const z of [-1, 1]) {
        cy(0.06, 0.062, rb, z * 0.09, g, 6);
        cy(0.032, 0.004, st, z * 0.1225, g, 24);
      }
      sc.add(g);
    }
  }
  const by = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer,
    bones = model.bones.map(() => {
      const b = new T.Bone();
      b.matrixAutoUpdate = false;
      return b;
    }),
    inv = model.bones.map((b) => new T.Matrix4().makeTranslation(-b.h[0], -b.h[1], -b.h[2])),
    skel = new T.Skeleton(bones, inv);
  const MT = {
    body: { roughness: 0.52, envMapIntensity: 0.75 },
    shorts: { color: 0x1a1b20, roughness: 0.92, envMapIntensity: 0.5, side: T.DoubleSide },
    band: { color: 0xa3141c, roughness: 0.8, side: T.DoubleSide },
    shoes: { roughness: 0.75 },
    hair: { roughness: 0.7, alphaTest: 0.4, side: T.DoubleSide, envMapIntensity: 0.5 },
    eyes: { roughness: 0.15, alphaTest: 0.5 },
    brows: { roughness: 0.9, transparent: true, alphaTest: 0.05, side: T.DoubleSide },
    lashes: { roughness: 0.9, transparent: true, alphaTest: 0.05, side: T.DoubleSide },
  };
  // Hair and beard: stacked thin layers, each showing only the strands that reach that height
  const strands = (n, draw) => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, 512, 512);
    let s = 7;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const v = Math.floor(70 + 185 * (i / n) * (0.55 + 0.45 * R()));
      g.strokeStyle = `rgb(${v},${v},${v})`;
      const x = R() * 512,
        y = R() * 512,
        a = R() * 6.283,
        q = R();
      for (const dx of [-512, 0, 512])
        for (const dy of [-512, 0, 512]) {
          if (x + dx < -40 || x + dx > 552 || y + dy < -40 || y + dy > 552) continue;
          draw(g, x + dx, y + dy, a, q);
        }
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const curlTex = strands(1500, (g, x, y, a, q) => {
      g.lineWidth = 2.5 + q * 3;
      g.beginPath();
      g.arc(x, y, 12 + q * 20, a, a + 2.4 + q * 2.2);
      g.stroke();
    }),
    beardTex = strands(9000, (g, x, y, a, q) => {
      g.lineWidth = 1.2 + q * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.cos(a) * 9,
        y + Math.sin(a) * 9,
        x + Math.cos(a + 0.9) * 17,
        y + Math.sin(a + 0.9) * 17,
      );
      g.stroke();
    });
  const FUR = {
    beard: { n: 12, len: 0.0075, tex: beardTex, rep: 8, col: 0x1a1410, beard: 1 },
    curls: { n: 26, len: 0.03, tex: curlTex, rep: 3.4, col: 0x1d1511, map: "hair" },
  };
  function fur(g, f) {
    const hm = f.map && new T.TextureLoader().load(textures[f.map], () => draw());
    for (let i = 0; i < f.n; i++) {
      const h = i / (f.n - 1),
        m = new T.MeshStandardMaterial({
          skinning: true,
          color: lin(f.col).multiplyScalar(0.45 + 1.5 * h),
          roughness: 0.95,
          envMapIntensity: 0.3 + 0.35 * h,
          transparent: true,
          depthWrite: false,
        });
      m.onBeforeCompile = (s) => {
        s.uniforms.uT = { value: f.tex };
        s.uniforms.uH = { value: h };
        s.uniforms.uM = { value: hm || f.tex };
        s.vertexShader =
          "attribute vec2 fuv;varying vec2 vF;varying vec3 vR;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nvF=fuv;vR=position;transformed+=normal*" +
              (f.beard ? 0.0004 + f.len * h : -0.004 + f.len * h).toFixed(5) +
              ";" +
              (f.beard
                ? ""
                : "float fr=smoothstep(.09,.15,position.z);transformed.y-=" +
                  (0.02 * h).toFixed(4) +
                  "*fr;transformed.z+=" +
                  (0.004 * h).toFixed(4) +
                  "*fr;"),
          );
        s.fragmentShader =
          "varying vec2 vF;varying vec3 vR;uniform sampler2D uT,uM;uniform float uH;\n" +
          s.fragmentShader.replace(
            "#include <alphatest_fragment>",
            "float st=texture2D(uT,vF*" +
              f.rep.toFixed(1) +
              (f.beard ? "" : "+vec2(sin(uH*5.),cos(uH*5.))*.035") +
              ").r;diffuseColor.rgb*=.35+1.1*st;" +
              (f.beard
                ? `
   vec3 q=vec3(abs(vR.x),vR.y-EYE,vR.z)*10.;float e=.075;
   float top=-.80+pow(max(q.x-.3,0.)/.46,1.5)*.78;float jaw=smoothstep(-e,e*1.6,top-q.y)*smoothstep(.27,.36,q.x);
   float chin=smoothstep(-e,e,-1.0-q.y)*(1.-smoothstep(.3,.4,q.x));float soul=smoothstep(.11,.05,q.x)*smoothstep(-.9,-.93,q.y)*step(-1.05,q.y);
   float dr=.14*smoothstep(.08,.36,q.x);float mus=smoothstep(.42,.3,q.x)*smoothstep(-.755-dr,-.70-dr,q.y)*smoothstep(-.575-dr*.7,-.65-dr*.7,q.y)*mix(.6,1.,smoothstep(.0,.1,q.x));
   float side=smoothstep(.33,.29,abs(q.x-.32)*4.)*step(q.y,-.72)*step(-1.05,q.y)*smoothstep(.27,.31,q.x);
   float lowr=-1.27+clamp((1.0-q.z)/.65,0.,1.)*.42;float mk=max(max(max(jaw,chin),max(soul,mus)),side)*smoothstep(lowr-.05,lowr+.05,q.y)*smoothstep(.5,.68,q.z)*(1.-smoothstep(-.12,.0,q.y));
   diffuseColor.a=mk*(uH<.01?.5:.8*smoothstep(.0,.3,st*mix(.5,1.,mk)-.2-uH*.6));if(diffuseColor.a<.02)discard;`.replace(
                    "EYE",
                    model.eye.toFixed(4),
                  )
                : "diffuseColor.a=smoothstep(.35,.75,texture2D(uM,vF).a)*(uH<.01?1.:smoothstep(.0,.14,st-.08-uH*.8));if(diffuseColor.a<.02)discard;"),
          );
      };
      m.customProgramCacheKey = () => (f.beard ? "beard" : "curl") + i;
      const o = new T.SkinnedMesh(g, m);
      o.frustumCulled = false;
      if (!i) o.normalizeSkinWeights();
      o.bind(skel, new T.Matrix4());
      o.receiveShadow = true;
      o.renderOrder = 5 + i;
      sc.add(o);
    }
  }
  let wait = 0;
  const ready = () => {
    if (--wait === 0) draw();
  };
  for (const p of model.parts) {
    const g = new T.BufferGeometry(),
      A = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(a, n));
    A(
      "position",
      Float32Array.from(new Int16Array(by(p.p)), (x) => x / 15000),
      3,
    );
    A(
      "normal",
      Float32Array.from(new Int8Array(by(p.n)), (x) => x / 127),
      3,
    );
    {
      const uv = Float32Array.from(new Uint16Array(by(p.t)), (x) => x / 65535);
      A("uv", uv, 2);
      if (FUR[p.name]) A("fuv", uv, 2);
    }
    A(
      "skinWeight",
      Float32Array.from(new Uint8Array(by(p.w)), (x) => x / 255),
      4,
    );
    A("skinIndex", Uint16Array.from(new Uint8Array(by(p.b))), 4);
    g.setIndex(new T.BufferAttribute(new Uint16Array(by(p.i)), 1));
    if (FUR[p.name]) {
      fur(g, FUR[p.name]);
      continue;
    }
    const o = { ...MT[p.name], skinning: true };
    if (o.color !== undefined) o.color = lin(o.color);
    if (textures[p.name]) {
      wait++;
      o.map = new T.TextureLoader().load(textures[p.name], ready);
      o.map.encoding = T.sRGBEncoding;
      o.map.anisotropy = 8;
    }
    const s = new T.SkinnedMesh(g, new T.MeshStandardMaterial(o));
    s.frustumCulled = false;
    s.normalizeSkinWeights();
    s.bind(skel, new T.Matrix4());
    s.castShadow = !["eyes", "brows", "lashes"].includes(p.name);
    s.receiveShadow = p.name !== "eyes";
    sc.add(s);
  }
  const put = (n, p, q) => bones[B[n].i].matrixWorld.compose(p, q, V(1, 1, 1));
  function weights(on, t) {
    for (const s of [-1, 1]) {
      const o = DB[s];
      o.visible = !!on;
      if (!on) continue;
      const h = -s,
        sd = h > 0 ? "L" : "R",
        R = RA[sd];
      if (holding(h, t)) {
        const m = bones[B["wrist." + sd].i].matrixWorld,
          p = V(0, 0, 0),
          q = Q();
        m.decompose(p, q, V(1, 1, 1));
        const f = R.fd.clone().applyQuaternion(q),
          n = R.n.clone().applyQuaternion(q);
        o.position.copy(p).addScaledVector(f, GRIP).addScaledVector(n, -0.03);
        o.quaternion.setFromUnitVectors(V(0, 0, 1), f.cross(n).normalize().multiplyScalar(h));
      } else {
        o.position.copy(HOME[s]);
        o.quaternion.set(0, 0, 0, 1);
      }
    }
    mat.rotation.y = on ? Math.PI / 2 : 0;
  }
  function pose() {
    const k = sample(move, time),
      err = [];
    for (const n of SP) put(n, ...k.sp[n]);
    const [p1, qc] = k.sp.spine01,
      at = (p, q, a, b) => p.clone().add(sub(rest(b), rest(a)).applyQuaternion(q));
    let q1 = qc.clone().slerp(k.ql, 0.35),
      q2 = qc.clone().slerp(k.ql, 0.7),
      a = at(p1, qc, "spine01", "neck01");
    put("neck01", a, q1);
    a = at(a, q1, "neck01", "neck02");
    put("neck02", a, q2);
    a = at(a, q2, "neck02", "head");
    put("head", a, k.ql);
    for (const s of "LR") {
      const j = s === "L" ? 1 : 0,
        g = j ? 1 : -1,
        H = k.h[j],
        R = RA[s];
      // shoulder blade lifts and glides as the arm goes up
      const c0 = at(p1, qc, "spine01", "clavicle." + s),
        dir = sub(H.p, at(p1, qc, "spine01", "upperarm01." + s))
          .applyQuaternion(qc.clone().invert())
          .normalize(),
        lift = Math.max(0, dir.y + 0.25) * 0.36,
        qcl = qc.clone().multiply(rx(0, 0, g * lift));
      put("clavicle." + s, c0, qcl);
      const c1 = at(c0, qcl, "clavicle." + s, "shoulder01." + s);
      put("shoulder01." + s, c1, qcl);
      const S = at(c1, qcl, "shoulder01." + s, "upperarm01." + s);
      const [el, w, pl] = ik(S, H.p, ARM[0], ARM[1], H.e.clone().applyQuaternion(qc)),
        du = sub(el, S).normalize(),
        df = sub(w, el).normalize(),
        qu = turn(R.u, R.pole, du, pl),
        qf = turn(R.f, R.pole, df, pl);
      const rel = qcl.clone().invert().multiply(qu),
        tw = twist(rel, R.u, 0.55).invert();
      put("upperarm01." + s, S, qu.clone().multiply(tw));
      put("upperarm02." + s, at(S, qu, "upperarm01." + s, "upperarm02." + s), qu);
      const qh = (H.qa || qf).clone().slerp(H.qb || qf, H.u);
      put("lowerarm01." + s, el, qf);
      const t2 = twist(qf.clone().invert().multiply(qh), R.f, 0.6);
      put("lowerarm02." + s, at(el, qf, "lowerarm01." + s, "lowerarm02." + s), qf.clone().multiply(t2));
      put("wrist." + s, w, qh);
      for (let f = 1; f <= 5; f++) {
        let p = at(w, qh, "wrist." + s, `finger${f}-1.${s}`),
          q = qh;
        for (let m = 1; m <= 3; m++) {
          if (f === 1) q = qh.clone().multiply(Q().slerp(R.th[m - 1], Math.max(0, H.k)));
          else {
            if (m === 1) q = qh.clone().multiply(Q().slerp(R.al[f], Math.max(0, H.k)));
            q = q.clone().multiply(Q().setFromAxisAngle(R.curl, H.k * [1.4, 1.7, 1.1][m - 1]));
          }
          const n = `finger${f}-${m}.${s}`;
          put(n, p, q);
          if (m < 3) p = at(p, q, n, `finger${f}-${m + 1}.${s}`);
        }
      }
      // legs
      const f = k.f[j],
        hp = k.P.clone().add(sub(rest("upperleg01." + s), hipMid).applyQuaternion(k.qh)),
        an = V(f[0], f[1], f[2]),
        kp = V(g * k.kn, 0, 1)
          .applyQuaternion(k.qh)
          .add(V(0, 0, 0.55)),
        [kn, a2, kq] = ik(hp, an, LEG[0], LEG[1], kp),
        L0 = rest("upperleg01." + s),
        K0 = rest("lowerleg01." + s),
        A0 = rest("foot." + s),
        z0 = V(0, 0, 1),
        qt = turn(sub(K0, L0), z0, sub(kn, hp), kq),
        ql = turn(sub(A0, K0), z0, sub(a2, kn), kq);
      put("upperleg01." + s, hp, k.qh.clone().slerp(qt, 0.78));
      put("upperleg02." + s, at(hp, qt, "upperleg01." + s, "upperleg02." + s), qt);
      put("lowerleg01." + s, kn, ql);
      put("lowerleg02." + s, at(kn, ql, "lowerleg01." + s, "lowerleg02." + s), ql);
      const fq = rx(f[3], f[5] || 0),
        tq = rx(f[4], f[5] || 0);
      put("foot." + s, a2, fq);
      put("toe1-1." + s, at(a2, fq, "foot." + s, "toe1-1." + s), tq);
      err.push(+a2.distanceTo(an).toFixed(3), +w.distanceTo(H.p).toFixed(3));
    }
    weights(!move.keys, time);
    reach = err;
    part = k.ph;
  }

  function draw() {
    if (!move || !stage.clientWidth || !stage.clientHeight) return;
    pose();
    const W = stage.clientWidth,
      H = stage.clientHeight,
      d = view.distance * Math.max(1, 1.1 / (W / H)),
      [x, y, z] = view.at;
    cam.position.set(x + Math.sin(angle) * d, y + d * 0.12, z + Math.cos(angle) * d);
    cam.lookAt(x, y, z);
    sc.fog.near = d + 0.7;
    sc.fog.far = d + 4.2;
    r.render(sc, cam);
  }
  new ResizeObserver(() => {
    const W = stage.clientWidth,
      H = stage.clientHeight;
    if (!W || !H) return;
    r.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    draw();
  }).observe(stage);
  return {
    canvas: r.domElement,
    // Show an exercise from exercises.js, seen from its best side.
    show(exercise) {
      move = { keys: KEYS[exercise.id], seconds: exercise.seconds };
      view = exercise.camera;
      angle = view.angle;
      time = 0;
    },
    // Draw the move this many seconds in, seen from an angle around the trainer.
    frame(seconds, from) {
      time = seconds;
      angle = from;
      draw();
      return part;
    },
    // How far each foot and hand is from where the pose wants it, for checks.
    reach: () => reach,
  };
}
