const MAX_SURFACES = 100;
const P = ["YZ", "XZ", "XY"];
const keys = ["offset", "start", "base", "length", "height", "thickness"];
const MIN_TILE = 0.5;
const PROJECT_SCHEMA = 3;
const ROOM_TYPES = {
  living: "Salon",
  lounge: "Oturma odası",
  bedroom: "Yatak odası",
  kitchen: "Mutfak",
  study: "Çalışma odası",
  bathroom: "Banyo",
  dining: "Yemek odası",
  free: "Serbest tasarım",
};
const ITEM_TYPES = {
  sofa: "Koltuk",
  table: "Masa",
  chair: "Sandalye",
  bed: "Yatak",
  cabinet: "Dolap",
  shelf: "Kitaplık",
  rug: "Halı",
  lamp: "Aydınlatma",
};

function checkSelections(roomType, items) {
  if (
    (roomType !== null &&
      (typeof roomType !== "string" || !Object.hasOwn(ROOM_TYPES, roomType))) ||
    !Array.isArray(items) ||
    items.some(
      (id) => typeof id !== "string" || !Object.hasOwn(ITEM_TYPES, id),
    ) ||
    new Set(items).size !== items.length
  )
    throw Error("Desteklenmeyen oda veya eşya seçimi");
}

// Retain the last approved boundary independently of the generated surfaces.
function matchesModel(a, b) {
  const equal = (x, y) => {
    if (x === y) return true;
    if (typeof x === "number" && typeof y === "number")
      return Math.abs(x - y) < 1e-8;
    return (
      !!x &&
      !!y &&
      typeof x === "object" &&
      typeof y === "object" &&
      Object.keys(x).length === Object.keys(y).length &&
      Object.keys(x).every((k) => Object.hasOwn(y, k) && equal(x[k], y[k]))
    );
  };
  return P.every((p) => equal(a[p], b[p]));
}
function checkedSketchRecord(record, planes, extended=false) {
  const { shape, dimensions, poly, undo, redo } = record;
  if (
    Object.keys(record).length !== (extended?6:5) || (extended && !Object.hasOwn(record,"graph")) ||
    !["rect", "l", "u"].includes(shape) ||
    !Array.isArray(dimensions) ||
    dimensions.length !== 6 ||
    !dimensions.every(Number.isFinite) ||
    ![undo, redo].every((stack) => Array.isArray(stack) && stack.length <= 60)
  )
    throw Error("Geçersiz oda geçmişi");
  const spec = roomSpec(shape, ...dimensions);
  for (const entry of [poly, ...undo, ...redo]) {
    const snapshot=extended && !Array.isArray(entry) && entry!==poly;
    if(snapshot && (Object.keys(entry).length!==2 || !entry.graph)) throw Error("Geçersiz geçmiş");
    const boundary=snapshot?entry.poly:entry;
    if (
      !Array.isArray(boundary) ||
      !boundary.every((p) => Array.isArray(p) && p.length === 2)
    )
      throw Error("Geçersiz oda sınırı");
    validatePoly(boundary);
    if(snapshot)graphModel(spec,boundary,entry.graph);
  }
  const edited = !sameSketch(poly, spec.poly);
  const generated = extended && record.graph!==null ? graphModel(spec,poly,record.graph) : roomModel({
    ...spec,
    edited,
    poly: edited ? simplifyPoly(poly) : poly,
  });
  if (!matchesModel(generated, planes))
    throw Error("Plan ve yüzeyler eşleşmiyor");
  return structuredClone(record);
}

// Only recover old wizard geometries that reproduce every original surface.
function legacySketch(model) {
  const tiles = model.XY;
  if (!tiles.length || !model.XZ.length) return null;
  const H = model.XZ[0].height,
    T = tiles[0].thickness;
  const W = Math.max(...tiles.map((w) => w.start + w.length));
  const D = Math.max(...tiles.map((w) => w.base + w.height));
  const last = tiles.at(-1);
  const candidates = [
    ["rect", 150, 150],
    ["l", W - last.length, last.height],
    ["u", W - 2 * last.length, last.height],
  ];
  for (const [shape, cw, cd] of candidates) {
    try {
      const dimensions = [W, D, H, T, cw, cd];
      const poly = roomSpec(shape, ...dimensions).poly;
      return checkedSketchRecord(
        { shape, dimensions, poly, undo: [], redo: [] },
        model,
      );
    } catch {}
  }
  if (!model.XZ.every((w) => w.footprint)) return null;
  try {
    const poly = model.XZ.map((w) => {
      const [x, y] = w.footprint[3],
        a = (w.rotation * Math.PI) / 180;
      return [
        w.start + x * w.length * Math.cos(a) - y * w.thickness * Math.sin(a),
        w.offset + x * w.length * Math.sin(a) + y * w.thickness * Math.cos(a),
      ];
    });
    // Repeated horizontal levels can differ by floating-point roundoff.
    for (const p of poly)
      for (const i of [0, 1])
        p[i] = poly.find((q) => Math.abs(q[i] - p[i]) < 1e-9)[i];
    const extent = (i) =>
      Math.max(...poly.map((p) => p[i])) - Math.min(...poly.map((p) => p[i]));
    return checkedSketchRecord(
      {
        shape: "rect",
        dimensions: [extent(0), extent(1), H, T, 150, 150],
        poly,
        undo: [],
        redo: [],
      },
      model,
    );
  } catch {
    return null;
  }
}
function migrateProject(data) {
  const version = Object.hasOwn(data, "schemaVersion") ? data.schemaVersion : 0;
  const allowed = ["unit", "planes", "schemaVersion"];
  if (version >= 2) allowed.push("roomType", "items");
  if (version >= 3) allowed.push("sketch");
  if(version>=5)allowed.push("interior");
  if (
    ![0, 1, 2, 3, 4, 5, 6].includes(version) ||
    data.unit !== "cm" ||
    Object.keys(data).some((k) => !allowed.includes(k))
  )
    throw Error("Desteklenmeyen proje");
  const roomType = version >= 2 ? data.roomType : null,
    items = version >= 2 ? data.items : [];
  checkSelections(roomType, items);
  const planes = checkedPlanes(data.planes);
  const sketch =
    version >= 3 ? checkedSketchRecord(data.sketch, planes,version===4||(version>=5&&Object.hasOwn(data.sketch,"graph"))) : null;
  return {
    schemaVersion: sketch ? version : 2,
    unit: "cm",
    roomType,
    items: [...items],
    planes,
    ...(sketch ? { sketch } : {}),
    ...(version>=5?{interior:checkedInterior(data.interior,version)}:{}),
  };
}
function projectState(data) {
  const { planes, unit, ...meta } = migrateProject(data);
  return meta.roomType === null && !meta.items.length && !meta.sketch
    ? planes
    : { ...planes, ...meta };
}
function readLocal(raw) {
  const data = JSON.parse(raw);
  if (Object.hasOwn(data, "planes")) return projectState(data);
  if (!Object.hasOwn(data, "schemaVersion")) return checkedPlanes(data);
  const { schemaVersion, roomType, items, sketch, interior, ...planes } = data;
  return projectState({
    schemaVersion,
    unit: "cm",
    roomType,
    items,
    planes,
    ...(Object.hasOwn(data,"interior")?{interior}:{}),
    ...(Object.hasOwn(data, "sketch") ? { sketch } : {}),
  });
}
function projectFile(model) {
  const {
    schemaVersion = 2,
    roomType = null,
    items = [],
    sketch,
    interior,
    ...planes
  } = model;
  return JSON.stringify(
    { schemaVersion, unit: "cm", roomType, items, planes, sketch, interior },
    null,
    schemaVersion===6?0:2,
  );
}
function def(p, i) {
  return {
    offset: i * 50,
    start: 0,
    base: 0,
    length: 300,
    height: p === "XY" ? 300 : 280,
    thickness: 10,
    rotation: 0,
    snap: null,
    fixed: i === 0,
  };
}
function validate(d) {
  let s = {};
  for (const p of P) {
    if (!Array.isArray(d[p]) || d[p].length > MAX_SURFACES) throw Error();
    s[p] = d[p].map((w, i) => {
      let v = {};
      for (const k of keys) {
        if (
          !Number.isFinite(w[k]) ||
          Math.abs(w[k]) > 100000 ||
          (["length", "height", "thickness"].includes(k) &&
            w[k] <
              (p === "XY" && w.footprint && k !== "thickness" ? MIN_TILE : 1))
        )
          throw Error();
        v[k] = w[k];
      }
      if (w.footprint !== undefined) {
        if (
          !Array.isArray(w.footprint) ||
          w.footprint.length !== 4 ||
          !w.footprint.every(
            (q) =>
              Array.isArray(q) &&
              q.length === 2 &&
              q.every((n) => Number.isFinite(n) && n >= 0 && n <= 1),
          )
        )
          throw Error("Geçersiz yüzey geometrisi");
        let ar = 0;
        for (let j = 0; j < 4; j++) {
          let a = w.footprint[j],
            b = w.footprint[(j + 1) % 4];
          ar += a[0] * b[1] - b[0] * a[1];
        }
        if (ar <= 1e-10) throw Error("Geçersiz yüzey alanı");
        for (let j = 0; j < 4; j++) {
          let a = w.footprint[j],
            b = w.footprint[(j + 1) % 4],
            c = w.footprint[(j + 2) % 4];
          if (
            (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <
            -1e-9
          )
            throw Error("Geçersiz yüzey köşesi");
        }
        v.footprint = w.footprint.map((q) => q.slice());
      }
      v.rotation =
        p === "XY"
          ? 0
          : Number.isFinite(w.rotation)
            ? Math.max(-180, Math.min(180, w.rotation))
            : 0;
      v.fixed = i === 0 && w.fixed !== false;
      v.snap =
        !v.footprint &&
        !v.fixed &&
        p !== "XY" &&
        w.snap &&
        ["YZ", "XZ"].includes(w.snap.p) &&
        Number.isInteger(w.snap.i) &&
        w.snap.i >= 0 &&
        w.snap.i < MAX_SURFACES &&
        [0, 1].includes(w.snap.end)
          ? { p: w.snap.p, i: w.snap.i, end: w.snap.end }
          : null;
      if (v.fixed) v.offset = v.start = v.base = 0;
      return v;
    });
  }
  for (const p of ["YZ", "XZ"])
    for (let i = 0; i < s[p].length; i++) {
      let w = s[p][i];
      if (w.snap && !s[w.snap.p][w.snap.i]) w.snap = null;
      let seen = new Set([p + ":" + i]),
        q = w.snap;
      while (q) {
        let key = q.p + ":" + q.i;
        if (seen.has(key)) {
          w.snap = null;
          break;
        }
        seen.add(key);
        q = s[q.p][q.i]?.snap;
      }
    }
  return s;
}
function checkedPlanes(data) {
  const checked = validate(data);
  // Legacy defaults may be added, but never drop or rewrite supplied fields.
  function preserved(input, result) {
    if (input === result) return true;
    return (
      input !== null &&
      result !== null &&
      typeof input === "object" &&
      typeof result === "object" &&
      Array.isArray(input) === Array.isArray(result) &&
      Object.keys(input).every(
        (k) => Object.hasOwn(result, k) && preserved(input[k], result[k]),
      )
    );
  }
  if (!preserved(data, checked)) throw Error("Desteklenmeyen kayıt");
  return checked;
}

// Schema 5 keeps the list and the placed scene independent. Reject malformed
// history before exposing any part of an imported record to the renderer.
function checkedInterior(layer,version=5){
  function check(test){if(!test)throw Error('Mobilya verileri veya işlem geçmişi geçersiz.')}
  function exact(obj,fields){
    check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===fields.length&&fields.every(k=>Object.hasOwn(obj,k)));
  }
  function piece(p){
    if(Kitchen.is(p))check(version===6&&(p.group===null||typeof p.group==='string'&&/^[-a-zA-Z0-9]{1,64}$/.test(p.group)));
    exact(p,[...(Kitchen.is(p)?['group']:[]),'id','family','model','params','x','y','z','angle','anchor','links','materials','catalog']);
    check(typeof p.id==='string'&&/^[-a-zA-Z0-9]{1,64}$/.test(p.id)&&typeof p.model==='string'&&typeof p.catalog==='string');
    check([p.x,p.y,p.z,p.angle].every(v=>Number.isFinite(v)&&Math.abs(v)<=100000));
    exact(p.anchor,['type','target']);
    check(['floor','wall','piece'].includes(p.anchor.type)&&(p.anchor.target===null||typeof p.anchor.target==='string'));
    check(Array.isArray(p.links)&&p.links.every(k=>typeof k==='string'));
    exact(p.materials,['wood','oak','linen','fabric','clay','metal']);
    check(Object.values(p.materials).every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)));
    Furniture.parts(p);
  }
  exact(layer,['pieces','undo','redo']);
  check(Array.isArray(layer.pieces));
  layer.pieces.forEach(piece);
  check(new Set(layer.pieces.map(p=>p.id)).size===layer.pieces.length);
  if(version===6)Joinery.validate(layer.pieces);
  for(const key of ['undo','redo']){
    const stack=layer[key],ids=new Map(layer.pieces.map(p=>[p.id,p]));
    check(Array.isArray(stack)&&stack.length<=60);
    for(const op of [...stack].reverse()){
      exact(op,['before','after']);
      if(version===6&&Array.isArray(op.before)){
        const from=key==='undo'?op.after:op.before,to=key==='undo'?op.before:op.after;
        for(const list of [from,to]){
          check(Array.isArray(list)&&new Set(list.map(p=>p.id)).size===list.length);
          list.forEach(piece);Joinery.validate(list);
        }
        check(from.length===ids.size&&from.every(p=>JSON.stringify(ids.get(p.id))===JSON.stringify(p)));
        ids.clear();for(const p of to)ids.set(p.id,p);
        continue;
      }
      check(!Kitchen.is(op.before)&&!Kitchen.is(op.after));
      if(op.before!==null)piece(op.before);
      if(op.after!==null)piece(op.after);
      check((op.before||op.after)&&(!op.before||!op.after||op.before.id===op.after.id));
      const from=key==='undo'?op.after:op.before,to=key==='undo'?op.before:op.after;
      if(from){check(JSON.stringify(ids.get(from.id))===JSON.stringify(from));ids.delete(from.id)}
      if(to){check(!ids.has(to.id));ids.set(to.id,to)}
    }
  }
  return structuredClone(layer);
}
