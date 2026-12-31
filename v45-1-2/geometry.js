function roomPolygon(shape, W, D, cw, cd) {
  if (shape === "rect")
    return [
      [0, 0],
      [W, 0],
      [W, D],
      [0, D],
    ];
  if (shape === "l")
    return [
      [0, 0],
      [W, 0],
      [W, D - cd],
      [W - cw, D - cd],
      [W - cw, D],
      [0, D],
    ];
  if (shape === "u") {
    let left = (W - cw) / 2,
      right = left + cw;
    return [
      [0, 0],
      [W, 0],
      [W, D],
      [right, D],
      [right, D - cd],
      [left, D - cd],
      [left, D],
      [0, D],
    ];
  }
  throw Error("Bilinmeyen oda şekli.");
}
function insideRoom(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    let a = poly[i],
      b = poly[j];
    if (
      a[1] > y !== b[1] > y &&
      x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside;
  }
  return inside;
}
function roomSpec(shape, W, D, H, T, cw, cd) {
  if (
    ![W, D, H].every((v) => Number.isFinite(v) && v >= 30 && v <= 10000) ||
    !Number.isFinite(T) ||
    T < 1 ||
    T > 1000
  )
    throw Error("Geçerli oda ölçüleri gir (30–10000 cm; kalınlık 1–1000 cm).");
  if (
    shape !== "rect" &&
    (!Number.isFinite(cw) ||
      !Number.isFinite(cd) ||
      cw < 1 ||
      cd < 1 ||
      cw >= W ||
      cd >= D ||
      D - cd < 30 ||
      (shape === "u" ? (W - cw) / 2 < 30 : W - cw < 30))
  )
    throw Error(
      "Girinti ölçülerini küçült. Kalan oda bölümleri en az 30 cm olmalı.",
    );
  if (shape === "u" && cw < 2 * T + 1)
    throw Error("U girintisi duvar kalınlıklarına göre çok dar.");
  if (shape === "l" && (cw < T || cd < T))
    throw Error("Girinti en az duvar kalınlığı kadar olmalı.");
  return {
    shape,
    W,
    D,
    H,
    T,
    cw,
    cd,
    poly: roomPolygon(shape, W, D, cw, cd),
    area: W * D - (shape === "rect" ? 0 : cw * cd),
  };
}
function roomModel(spec) {
  if (spec.edited) return editedRoomModel(spec);
  let { poly, T, H } = spec,
    s = { YZ: [], XZ: [], XY: [] };
  const make = (p, x, y, z, l, hh, t) => {
    let w = {
      ...def(p, s[p].length),
      fixed: false,
      snap: null,
      rotation: 0,
      length: l,
      height: hh,
      thickness: t,
    };
    if (p === "XZ") {
      w.start = x;
      w.offset = y;
      w.base = z;
    } else if (p === "YZ") {
      w.offset = x;
      w.start = y;
      w.base = z;
    } else {
      w.start = x;
      w.base = y;
      w.offset = z;
    }
    s[p].push(w);
  };
  for (let i = 0; i < poly.length; i++) {
    let a = poly[i],
      b = poly[(i + 1) % poly.length],
      prev = poly[(i + poly.length - 1) % poly.length],
      next = poly[(i + 2) % poly.length],
      dx = Math.sign(b[0] - a[0]),
      dy = Math.sign(b[1] - a[1]);
    let convexA =
        (a[0] - prev[0]) * (b[1] - a[1]) - (a[1] - prev[1]) * (b[0] - a[0]) > 0,
      convexB =
        (b[0] - a[0]) * (next[1] - b[1]) - (b[1] - a[1]) * (next[0] - b[0]) > 0;
    // Horizontal walls fill convex corners; vertical walls trimmed at concave corners to avoid overlap.
    if (dx) {
      let start = Math.min(a[0], b[0]) - (dx > 0 ? convexA : convexB) * T,
        end = Math.max(a[0], b[0]) + (dx > 0 ? convexB : convexA) * T;
      make("XZ", start, a[1] - (dx > 0 ? T : 0), 0, end - start, H, T);
    } else {
      let start = Math.min(a[1], b[1]) + (dy > 0 ? !convexA : !convexB) * T,
        end = Math.max(a[1], b[1]) - (dy > 0 ? !convexB : !convexA) * T;
      if (end - start < 1)
        throw Error("Girinti kenarı duvar kalınlığına göre çok kısa.");
      make("YZ", a[0] - (dy < 0 ? T : 0), start, 0, end - start, H, T);
    }
  }
  let xs = [...new Set(poly.map((p) => p[0]))].sort((a, b) => a - b),
    ys = [...new Set(poly.map((p) => p[1]))].sort((a, b) => a - b);
  for (let j = 0; j < ys.length - 1; j++) {
    let start = null;
    for (let i = 0; i < xs.length - 1; i++) {
      let inside = insideRoom(
        (xs[i] + xs[i + 1]) / 2,
        (ys[j] + ys[j + 1]) / 2,
        poly,
      );
      if (inside && start === null) start = xs[i];
      if (start !== null && (!inside || i === xs.length - 2)) {
        let end = inside && i === xs.length - 2 ? xs[i + 1] : xs[i];
        make("XY", start, ys[j], -T, end - start, ys[j + 1] - ys[j], T);
        start = null;
      }
    }
  }
  return validate(s);
}
const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0],
  sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]],
  add2 = (a, b) => [a[0] + b[0], a[1] + b[1]],
  scale2 = (a, t) => [a[0] * t, a[1] * t],
  len2 = (a) => Math.hypot(...a),
  norm2 = (a) => scale2(a, 1 / len2(a)),
  polyArea = (poly) =>
    poly.reduce((s, a, i) => s + cross2(a, poly[(i + 1) % poly.length]), 0) / 2;
function simplifyPoly(poly) {
  let q = poly.map((p) => p.slice()),
    again = true;
  while (again && q.length > 3) {
    again = false;
    for (let i = 0; i < q.length; i++) {
      let a = q[(i + q.length - 1) % q.length],
        b = q[i],
        c = q[(i + 1) % q.length],
        u = sub2(b, a),
        v = sub2(c, b);
      if (
        len2(u) < 1e-7 ||
        len2(v) < 1e-7 ||
        (Math.abs(cross2(u, v)) < 1e-7 && u[0] * v[0] + u[1] * v[1] > 0)
      ) {
        q.splice(i, 1);
        again = true;
        break;
      }
    }
  }
  return q;
}
function segmentsMeet(a, b, c, d) {
  let u = sub2(b, a),
    v = sub2(d, c),
    w = sub2(c, a),
    den = cross2(u, v),
    eps = 1e-8;
  if (Math.abs(den) < eps) {
    if (Math.abs(cross2(w, u)) > eps) return false;
    let k = Math.abs(u[0]) > Math.abs(u[1]) ? 0 : 1;
    return (
      Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k])) <=
      Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k])) + eps
    );
  }
  let t = cross2(w, v) / den,
    s = cross2(w, u) / den;
  return t >= -eps && t <= 1 + eps && s >= -eps && s <= 1 + eps;
}
function validatePoly(poly) {
  if (
    poly.length < 3 ||
    poly.length > 48 ||
    polyArea(poly) < 30 ||
    !poly.every((p) =>
      p.every((v) => Number.isFinite(v) && Math.abs(v) < 20000),
    )
  )
    throw Error("Oda sınırı geçersiz veya çok karmaşık.");
  for (let i = 0; i < poly.length; i++) {
    let a = poly[i],
      b = poly[(i + 1) % poly.length];
    if (len2(sub2(b, a)) < 1) throw Error("Her duvar en az 1 cm olmalı.");
    let prev = poly[(i + poly.length - 1) % poly.length],
      u = sub2(a, prev),
      v = sub2(b, a);
    if (Math.abs(cross2(u, v)) < 1e-7 && u[0] * v[0] + u[1] * v[1] < 0)
      throw Error("Duvarlar üst üste biniyor.");
    for (let j = i + 1; j < poly.length; j++) {
      if (j === i + 1 || (i === 0 && j === poly.length - 1)) continue;
      if (segmentsMeet(a, b, poly[j], poly[(j + 1) % poly.length]))
        throw Error("Duvarlar kesişiyor. Ölçüleri küçült.");
    }
  }
  return poly;
}
function editBoundary(poly, pick, mode, width, depth, offset) {
  if (!pick || ![width, depth].every((v) => Number.isFinite(v) && v >= 1))
    throw Error("Geçerli ölçüler gir.");
  let n = poly.length,
    i = pick.i,
    a = poly[i],
    b = poly[(i + 1) % n],
    q = poly.map((p) => p.slice());
  if (mode === "angle") {
    if (pick.kind !== "corner") throw Error("Bir köşe seç.");
    let prev = poly[(i + n - 1) % n],
      next = b,
      u = sub2(prev, a),
      v = sub2(next, a);
    if (width >= len2(u) - 1 || depth >= len2(v) - 1)
      throw Error("Açılı köşe komşu duvarlardan kısa olmalı.");
    if (cross2(sub2(a, prev), sub2(next, a)) <= 0)
      throw Error("Bu işlem dışbükey köşelerde kullanılabilir.");
    q.splice(
      i,
      1,
      add2(a, scale2(norm2(u), width)),
      add2(a, scale2(norm2(v), depth)),
    );
  } else {
    if (pick.kind !== "edge") throw Error("Bir duvar seç.");
    let u = norm2(sub2(b, a)),
      L = len2(sub2(b, a));
    if (!Number.isFinite(offset) || offset < 0 || offset + width > L + 1e-8)
      throw Error("Genişlik ve konum seçili duvara sığmalı.");
    let p = add2(a, scale2(u, offset)),
      r = add2(a, scale2(u, offset + width)),
      normal = [-u[1], u[0]],
      d = scale2(normal, depth * (mode === "out" ? -1 : 1));
    q.splice(i + 1, 0, p, add2(p, d), add2(r, d), r);
  }
  return validatePoly(
    q.filter((p, j) => len2(sub2(p, q[(j + q.length - 1) % q.length])) > 1e-7),
  );
}
function offsetRoom(poly, T, graph) {
  let out = [];
  for (let i = 0; i < poly.length; i++) {
    let a = poly[(i + poly.length - 1) % poly.length],
      b = poly[i],
      c = poly[(i + 1) % poly.length],
      u = norm2(sub2(b, a)),
      v = norm2(sub2(c, b)),
      prev = graph?.walls[(i+poly.length-1)%poly.length].thickness ?? T,
      next = graph?.walls[i].thickness ?? T,
      p = add2(b, [prev * u[1], -prev * u[0]]),
      q = add2(b, [next * v[1], -next * v[0]]),
      den = cross2(u, v);
    if (Math.abs(den) < 1e-8) {
      if (graph && prev === next && dotRoom(u,v)>0) {out.push(p);continue}
      throw Error("Düz devam eden duvarlarda aynı kalınlığı kullanın.");
    }
    let o = add2(p, scale2(u, cross2(sub2(q, p), v) / den));
    if (len2(sub2(o, b)) > 20 * Math.max(prev,next)) throw Error("Köşe çok sivri; açıyı büyüt.");
    out.push(o);
  }
  validatePoly(out);
  return out;
}
function editedRoomModel(spec) {
  let { poly, T, H } = spec,
    s = { YZ: [], XZ: [], XY: [] };
  validatePoly(poly);
  let out = offsetRoom(poly, T, spec.graph);
  function prism(p, points, z, height, rotation = 0) {
    let ang = (rotation * Math.PI) / 180,
      c = Math.cos(ang),
      sn = Math.sin(ang),
      local = points.map((q) => [q[0] * c + q[1] * sn, -q[0] * sn + q[1] * c]);
    let x0 = Math.min(...local.map((q) => q[0])),
      x1 = Math.max(...local.map((q) => q[0])),
      y0 = Math.min(...local.map((q) => q[1])),
      y1 = Math.max(...local.map((q) => q[1])),
      dx = x1 - x0,
      dy = y1 - y0;
    const min = p === "XY" ? MIN_TILE : 1;
    if (dx < min || dy < min)
      throw Error("Geometri parçası " + min + " cm sınırının altında.");
    let w = {
      ...def(p, s[p].length),
      fixed: false,
      snap: null,
      rotation,
      length: dx,
      height: p === "XY" ? dy : height,
      thickness: p === "XY" ? T : dy,
      footprint: local.map((q) =>
        [(q[0] - x0) / dx, (q[1] - y0) / dy].map((v) =>
          Math.max(0, Math.min(1, v)),
        ),
      ),
    };
    let X = x0 * c - y0 * sn,
      Y = x0 * sn + y0 * c;
    if (p === "XY") {
      w.start = X;
      w.base = Y;
      w.offset = z;
    } else {
      w.start = X;
      w.offset = Y;
      w.base = z;
    }
    s[p].push(w);
  }
  for (let i = 0; i < poly.length; i++) {
    let j = (i + 1) % poly.length,
      a = poly[i],
      b = poly[j],
      u = sub2(b, a),
      rotation = (Math.atan2(u[1], u[0]) * 180) / Math.PI,
      quad = [out[i], out[j], b, a];
    if (polyArea(quad) <= 1e-8) throw Error("Duvar kalınlığı köşeye sığmıyor.");
    prism("XZ", quad, 0, spec.graph?.walls[i].height ?? H, rotation);
  }
  for(const e of spec.graph?.elements || []){
    if(e.kind!=='partition')continue;
    const f=featureFrame(poly,spec.graph,e);
    prism("XZ",featureZone(f,e,T),0,e.height,Math.atan2(f.u[1],f.u[0])*180/Math.PI);
  }
  // Exact horizontal trapezoid decomposition; no stair-step approximation.
  let ys = [...new Set(poly.map((p) => p[1]))].sort((a, b) => a - b);
  for (let j = 0; j < ys.length - 1; j++) {
    let y0 = ys[j],
      y1 = ys[j + 1],
      mid = (y0 + y1) / 2,
      edges = [];
    for (let i = 0; i < poly.length; i++) {
      let a = poly[i],
        b = poly[(i + 1) % poly.length];
      if (mid <= Math.min(a[1], b[1]) || mid >= Math.max(a[1], b[1])) continue;
      let x = (y) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
      edges.push({ mid: x(mid), lo: x(y0), hi: x(y1) });
    }
    edges.sort((a, b) => a.mid - b.mid);
    if (edges.length % 2) throw Error("Zemin sınırı geçersiz.");
    for (let k = 0; k < edges.length; k += 2) {
      let a = edges[k],
        b = edges[k + 1];
      prism(
        "XY",
        [
          [a.lo, y0],
          [b.lo, y0],
          [b.hi, y1],
          [a.hi, y1],
        ],
        -T,
        T,
      );
    }
  }
  return validate(s);
}
