// Draft selections live only for this wizard session. The geometry editor
// keeps its own undo stack until the user commits the complete project.
const roomIcons = {
  living:
    "M6 17v-5a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v5M16 9v8M5 23v3m22-3v3M3 23v-7a2 2 0 0 1 4 0v2h18v-2a2 2 0 0 1 4 0v7Z",
  lounge:
    "M9 17V9q0-3 3-3h8q3 0 3 3v8M6 23v-8a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v8ZM9 23v3m14-3v3",
  bedroom: "M4 25V7m0 15h24v3M4 16h24v6M7 16v-4h6v4m3 0v-5h9q3 0 3 5",
  kitchen: "M5 9h22v18H5ZM5 15h22M9 19h14v5H9ZM9 6h4m6 0h4M10 12h1m9 0h2",
  study: "M3 19h26M6 19v8m20-8v8M8 5h16v10H8ZM16 15v4m2 4h8",
  bathroom:
    "M3 16h26M5 16q0 9 7 9h8q7 0 7-9M8 16V8a3 3 0 0 1 6 0m-2 1h4M10 25l-1 2m13-2 1 2",
  dining:
    "M9 16h14m-12 0v10m10-10v10M3 11v15m0-6h5v6m21-15v15m0-6h-5v6M16 3v4m-4 4a4 4 0 0 1 8 0Z",
  free: "M5 13V5h8m6 0h8v8m0 6v8h-8m-6 0H5v-8m5-3h12m-6-6v12",
};
let draftType;
function setupSelections() {
  for (const [id, name] of Object.entries(ROOM_TYPES)) {
    const card = document.createElement("button");
    card.dataset.room = id;
    card.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${roomIcons[id]}"/></svg><span>${name}</span>`;
    card.onclick = () => selectRoom(id);
    $("roomTypes").append(card);
  }
  for (const [id, name] of Object.entries(ITEM_TYPES)) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = id;
    label.append(input, name);
    $("itemChoices").append(label);
  }
}
function selectRoom(id) {
  draftType = id;
  for (const card of $("roomTypes").children)
    card.setAttribute("aria-pressed", String(card.dataset.room === id));
  $("roomLabel").textContent = ROOM_TYPES[id];
}
function resetSelections() {
  selectRoom("free");
  for (const input of $("itemChoices").querySelectorAll("input"))
    input.checked = false;
}
function selectedProject(planes) {
  const items = Array.from(
    $("itemChoices").querySelectorAll(":checked"),
    (el) => el.value,
  );
  return projectState({
    schemaVersion: PROJECT_SCHEMA,
    unit: "cm",
    roomType: draftType,
    items,
    planes,
  });
}

function renderWizard() {
  syncVisualViewport();
  setSketchFullscreen(wizardPage === 3);
  updateGuideHint();
  const titles = [
    "Oda türü",
    "Oda ölçüleri",
    "Oda geometrisi",
    "Mobilya ve eşya seçimi",
  ];
  $("wizardStep").textContent = "ADIM " + wizardPage + " / 4";
  $("wizardProgress").style.width = (wizardPage / 4) * 100 + "%";
  $("wizardTitle").textContent = titles[wizardPage - 1];
  $("wizardDescription").textContent = [
    "Hangi odayı tasarlamak istiyorsun?",
    "Odanın şeklini seç ve iç ölçülerini santimetre olarak gir.",
    "Köşeleri sürükleyerek planını tamamla.",
    "Seçimlerin liste olarak kaydedilir. Eşyalar 3D modele eklenmez.",
  ][wizardPage - 1];
  $("roomTypes").hidden = wizardPage !== 1;
  $("wizardShapes").hidden = wizardPage !== 2;
  $("wizardBack").textContent = wizardPage === 4 ? "Odayı düzenle" : "Geri";
  $("wizardDimensions").hidden = wizardPage !== 2;
  $("roomEditor").hidden = wizardPage !== 3;
  $("wizardReview").hidden = wizardPage !== 4;
  $("wizardPreviewWrap").hidden = wizardPage === 1 || wizardPage === 4;
  $("cutWLabel").hidden = $("cutDLabel").hidden = wizardShape === "rect";
  $("wizardBack").hidden = wizardPage === 1;
  $("wizardNext").textContent =
    wizardPage === 4
      ? "Odamı oluştur"
      : wizardPage === 3
        ? "Planı onayla"
        : "Devam et";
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
    next = selectedProject(roomModel(readRoomSpec()));
  } catch (e) {
    $("wizardError").textContent = e.message;
    return false;
  }
  if (
    P.some((p) => state[p].length) &&
    !confirm(
      "Mevcut tasarım yeni oda ile değiştirilsin mi? Geri al ile eski tasarıma dönebilirsin.",
    )
  )
    return false;
  cancelTransform();
  transformMode = null;
  propertyOpen = false;
  historyField = null;
  closeWizard();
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
  $("welcomeFree").onclick = showWorkspace;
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
    if (wizardPage === 4) commitWizard();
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
