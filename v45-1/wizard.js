let draftType,
  editingExisting = false;
const recommendations = {
  living: ["sofa", "table", "rug", "lamp"],
  lounge: ["sofa", "shelf", "rug", "lamp"],
  bedroom: ["bed", "cabinet", "rug", "lamp"],
  kitchen: ["cabinet", "table", "chair", "lamp"],
  study: ["table", "chair", "shelf", "lamp"],
  bathroom: ["cabinet", "shelf", "rug", "lamp"],
  dining: ["table", "chair", "cabinet", "lamp"],
  free: Object.keys(ITEM_TYPES),
};
function setupSelections() {
  Object.entries(ROOM_TYPES).forEach(([id, name], i) => {
    const card = document.createElement("button");
    card.dataset.room = id;
    card.innerHTML =
      '<i class="roomArt" aria-hidden="true"></i><span>' + name + "</span>";
    card.firstChild.style.backgroundPosition =
      ((i % 4) * 100) / 3 + "% " + (i < 4 ? 0 : 100) + "%";
    card.onclick = () => selectRoom(id);
    $("roomTypes").append(card);
  });
  $("propertiesTool").onclick = () => {
    closeProjectMenu();
    renderItems(false);
    $("itemsPanel").showModal();
  };
  $("allItems").onclick = () => renderItems(true);
  $("suggestItems").onclick = () => renderItems(false);
  $("closeItems").onclick = () => $("itemsPanel").close();
  $("returnRoom").onclick = resumeRoom;
}
function renderItems(all) {
  renderCatalog(all);
  const type = state.roomType || "free",
    selected = state.items || [];
  $("roomLabel").textContent = ROOM_TYPES[type];
  $("suggestItems").setAttribute("aria-pressed", String(!all));
  $("allItems").setAttribute("aria-pressed", String(all));
  const list = $("itemChoices");
  list.replaceChildren();
  for (const id of all ? Object.keys(ITEM_TYPES) : recommendations[type]) {
    const label = document.createElement("label"),
      input = document.createElement("input");
    input.type = "checkbox";
    input.value = id;
    input.checked = selected.includes(id);
    input.onchange = () => {
      const items = new Set(state.items || []);
      if (input.checked) items.add(id);
      else items.delete(id);
      state = {
        ...state,
        schemaVersion: state.schemaVersion || 2,
        roomType: state.roomType ?? null,
        items: [...items],
      };
      draw();
      showChosen();
    };
    label.append(input, ITEM_TYPES[id]);
    list.append(label);
  }
  showChosen();
}
function showChosen() {
  const names = (state.items || []).map((id) => ITEM_TYPES[id]);
  $("chosen").textContent = names.length
    ? "Listem · " + names.join(", ")
    : "Henüz seçim yapmadın.";
}
function selectRoom(id) {
  draftType = id;
  for (const card of $("roomTypes").children)
    card.setAttribute("aria-pressed", String(card.dataset.room === id));
}
function resetSelections() {
  editingExisting = false;
  selectRoom("free");
}
function selectedProject(planes) {
  const dimensions = roomFields.map((id) => $(id).valueAsNumber);
  if (wizardShape === "rect")
    for (const i of [4, 5])
      if (!Number.isFinite(dimensions[i])) dimensions[i] = 150;
  return projectState({
    schemaVersion: extendedSketch()?4:PROJECT_SCHEMA,
    unit: "cm",
    roomType: draftType,
    items: editingExisting ? state.items || [] : [],
    planes,
    sketch: {
      ...(extendedSketch()?{graph:editGraph}:{}),
      shape: wizardShape,
      dimensions,
      poly: editPoly,
      undo: editHistory,
      redo: editRedoStack,
    },
  });
}
function resumeRoom() {
  selectPiece(null);
  const sketch = state.sketch || legacySketch(state);
  if (!sketch) {
    alert(
      "Bu eski projenin oda sınırı güvenle belirlenemedi. Özgün model ve eşya listen korunuyor.",
    );
    return;
  }
  closeProjectMenu();
  if (document.body.classList.contains("focus-mode")) $("expand").click();
  openWizard();
  editingExisting = true;
  selectRoom(state.roomType || "free");
  wizardShape = sketch.shape;
  roomFields.forEach((id, i) => ($(id).value = sketch.dimensions[i]));
  wizardPage = 3;
  prepareEditor();
  editPoly = cloneSketch(sketch.poly);
  editGraph=structuredClone(sketch.graph??null);
  editHistory = structuredClone(sketch.undo);
  editRedoStack = structuredClone(sketch.redo);
  updateSketchChanged();
  renderWizard();
}
function renderWizard() {
  syncVisualViewport();
  setSketchFullscreen(wizardPage === 3);
  updateGuideHint();
  const titles = ["Oda tipi", "Oda ölçüleri", "Oda geometrisi"];
  $("wizardStep").textContent = "ADIM " + wizardPage + " / 4";
  $("wizardProgress").style.width = (wizardPage / 4) * 100 + "%";
  $("wizardTitle").textContent = titles[wizardPage - 1];
  $("wizardDescription").textContent = [
    "Hangi odayı tasarlamak istiyorsun?",
    "Odanın şeklini seç ve iç ölçülerini santimetre olarak gir.",
    "Köşeleri sürükleyerek planını tamamla.",
  ][wizardPage - 1];
  $("roomTypes").hidden = wizardPage !== 1;
  $("wizardShapes").hidden = wizardPage !== 2;
  $("wizardBack").textContent = "Geri";
  $("wizardDimensions").hidden = wizardPage !== 2;
  $("roomEditor").hidden = wizardPage !== 3;

  $("wizardPreviewWrap").hidden = wizardPage === 1;
  $("cutWLabel").hidden = $("cutDLabel").hidden = wizardShape === "rect";
  $("wizardBack").hidden = wizardPage === 1;
  $("wizardNext").textContent =
    wizardPage === 3 ? "3D tasarıma geç" : "Devam et";
  for (let [id, shape] of [
    ["shapeRect", "rect"],
    ["shapeL", "l"],
    ["shapeU", "u"],
  ]) {
    $(id).classList.toggle("active", wizardShape === shape);
    $(id).setAttribute("aria-pressed", String(wizardShape === shape));
  }
  $("wizardError").textContent = "";
  $("wizardNext").disabled = false;
  if (wizardPage === 2 || wizardPage === 3) {
    try {
      if (wizardPage >= 3) prepareEditor();
      let spec = readRoomSpec();
      roomModel(spec);
      if(wizardPage===3 && editGraph)graphModel(spec,editPoly,editGraph);
      if (wizardPage === 3) {
        renderEditor();
        if (editMode) $("wizardNext").disabled = true;
      }
      previewRoom(spec);
    } catch (e) {
      $("wizardError").textContent = e.message || "Ölçüleri kontrol et.";
      $("wizardPreview").innerHTML = "";
      $("wizardSummary").textContent = "";
      $("wizardNext").disabled = true;
    }
  }
}
function commitWizard() {
  let next;
  try {
    next = selectedProject(editGraph?graphModel(readBaseSpec(),editPoly,editGraph):roomModel(readRoomSpec()));
    if(editingExisting && state.interior)next={...next,schemaVersion:state.schemaVersion,interior:state.interior};
  } catch (e) {
    $("wizardError").textContent = e.message;
    return false;
  }
  if (
    !editingExisting &&
    P.some((p) => state[p].length) &&
    !confirm("Mevcut tasarım yeni oda ile değiştirilsin mi?")
  )
    return false;
  cancelTransform();
  transformMode = null;
  propertyOpen = false;
  historyField = null;
  closeWizard();
  wizardPage = 4;
  showWorkspace();
  showView(prog ? "3d" : "plan");
  state = next;
  active = "XZ";
  selected = -1;
  resetCamera();
  controls();
  refreshProperties();
  draw();
  return true;
}
function bindWizard() {
  $("welcomeNew").onclick = openWizard;
  $("welcomeContinue").onclick = showWorkspace;
  $("welcomeFree").onclick = openWizard;
  $("welcomeLoad").onclick = () => $("file").click();
  $("workspaceHome").onclick = showWelcome;
  $("wizardCancel").onclick = closeWizard;
  $("wizardBack").onclick = () => {
    closeRepair();
    if (editDrag) endSketchDrag(false);
    wizardPage = Math.max(1, wizardPage - 1);
    $("wizardBody").scrollTop = 0;
    renderWizard();
  };
  $("wizardNext").onclick = () => {
    if (editDrag || repairChoices.length || $("wizardNext").disabled) return;
    if(wizardPage===2 && extendedSketch()){
      try{
        const spec=readBaseSpec();
        if(!sameSketch(spec.poly,editBase))throw Error("Bağlı planı korumak için ölçüleri geri alın. Duvarı 3. adımda düzenleyin.");
        if(editGraph)graphModel(spec,editPoly,editGraph);
        for(const h of [...editHistory,...editRedoStack])if(h.graph)graphModel(spec,h.poly,h.graph);
      }catch(e){$("wizardError").textContent=e.message;return}
    }
    if (
      wizardPage === 2 &&
      editPoly &&
      (sketchChanged || editHistory.length || editRedoStack.length) &&
      !sameSketch(readBaseSpec().poly, editBase) &&
      !confirm(
        "Yeni ölçülerle plan yeniden çizilecek. Köşe düzenlemeleri ve geçmişi sıfırlansın mı?",
      )
    )
      return;
    if (wizardPage === 3) commitWizard();
    else {
      wizardPage++;
      $("wizardBody").scrollTop = 0;
      renderWizard();
    }
  };
  for (let [id, shape] of [
    ["shapeRect", "rect"],
    ["shapeL", "l"],
    ["shapeU", "u"],
  ])
    $(id).onclick = () => chooseRoomShape(shape);
  for (let id of roomFields) $(id).oninput = renderWizard;
}
