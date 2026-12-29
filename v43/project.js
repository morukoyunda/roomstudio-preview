const MAX_SURFACES = 100;
const P = ["YZ", "XZ", "XY"];
const keys = ["offset", "start", "base", "length", "height", "thickness"];
const MIN_TILE = 0.5;
const PROJECT_SCHEMA = 2;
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
    new Set(items).size !== items.length ||
    (roomType === null && items.length)
  )
    throw Error("Desteklenmeyen oda veya eşya seçimi");
}

// Old projects have no inferred room type. Never discard unfamiliar metadata.
function migrateProject(data) {
  const version = Object.hasOwn(data, "schemaVersion") ? data.schemaVersion : 0;
  const fields = ["unit", "planes", "schemaVersion"];
  if (version === PROJECT_SCHEMA) fields.push("roomType", "items");
  if (
    ![0, 1, PROJECT_SCHEMA].includes(version) ||
    data.unit !== "cm" ||
    Object.keys(data).some((key) => !fields.includes(key))
  )
    throw Error("Desteklenmeyen proje");
  const roomType = version === PROJECT_SCHEMA ? data.roomType : null;
  const items = version === PROJECT_SCHEMA ? data.items : [];
  checkSelections(roomType, items);
  return {
    schemaVersion: PROJECT_SCHEMA,
    unit: "cm",
    roomType,
    items: [...items],
    planes: checkedPlanes(data.planes),
  };
}

function projectState(data) {
  const { planes, roomType, items } = migrateProject(data);
  return roomType === null
    ? planes
    : { ...planes, schemaVersion: PROJECT_SCHEMA, roomType, items };
}

function readLocal(raw) {
  const data = JSON.parse(raw);
  if (Object.hasOwn(data, "planes")) return projectState(data);
  if (!Object.hasOwn(data, "schemaVersion")) return checkedPlanes(data);
  const { schemaVersion, roomType, items, ...planes } = data;
  return projectState({ schemaVersion, unit: "cm", roomType, items, planes });
}

function projectFile(model) {
  const { schemaVersion, roomType = null, items = [], ...planes } = model;
  return JSON.stringify(
    { schemaVersion: PROJECT_SCHEMA, unit: "cm", roomType, items, planes },
    null,
    2,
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
