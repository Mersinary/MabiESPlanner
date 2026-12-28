let lastSlotType = "weapon";
let enchantModifierData = {};
let currentPanel = null;
let activeSet = 2;
let lastSlotName = null;

const equipmentSets = JSON.parse(localStorage.getItem("equipmentSets")) || {
 1: {}, 2: {}, 3: {}, 4: {}
};

const CATEGORY_MAP = {
  "mixed": ["gloves", "shoes"],
  "all equipment": ["weapon","armor","helmet","shoes","gloves","accessory","shield"],
  "shield": ["shield", "weapon"],
  "instrument": ["weapon"],
  "murias relic": ["murias relic"],
  "kitchen": [] // ignored
};

fetch("https://script.google.com/macros/s/AKfycbxydNomD_kYWhIiYwNLV6y1hfZVnb3UPeDm0ZyfMMUh1lQVM5aTjTooTFemolrBRG98/exec?mode=api")
  .then(r => r.json())
  .then(data => {
    console.log("Enchant data:", data);
    buildModifierData(data);
  });

function buildModifierData(rows) {
  enchantModifierData = {};

  const ALL = ["weapon","armor","helmet","shoes","gloves","accessory","shield"];

  rows.forEach(row => {
    const type = row.type.trim().toLowerCase();
    const slot = row.slot?.trim().toLowerCase();
    if (slot !== "prefix" && slot !== "suffix") return;

    const entry = {
  name: row.name,
  min: Number(row.min),
  max: Number(row.max),
  price: Number(row.price),
  condition: row.condition,
  id: row.id,
  updated: row.updated,
  damage: row.damage
};

    let categories;

    if (CATEGORY_MAP.hasOwnProperty(type)) {
      categories = CATEGORY_MAP[type];
    } else {
      categories = [type];
    }

    if (categories.length === 0) return;

    categories.forEach(cat => {
      if (!enchantModifierData[cat]) {
        enchantModifierData[cat] = { prefix: [], suffix: [] };
      }
      enchantModifierData[cat][slot].push(entry);
    });
  });

  populateModifierDropdowns("weapon");
}

function closeItemPanel(e) {
  if (currentPanel && currentPanel.contains(e?.target)) return;
  if (currentPanel) currentPanel.remove();
  currentPanel = null;
}

function openItemPanel(slot) {
  closeItemPanel();

  const slotType = slot.classList[1];
  lastSlotName = slot.dataset.slot;
  lastSlotType = slotType;
  populateModifierDropdowns(slotType, slot.dataset.slot);

 // Restore previously selected prefix/suffix enchant
const savedPrefixEnchant = localStorage.getItem(lastSlotName + "_prefixEnchant");
const savedSuffixEnchant = localStorage.getItem(lastSlotName + "_suffixEnchant");

if (savedPrefixEnchant) {
  document.getElementById("prefix-select").value = savedPrefixEnchant;
}
if (savedSuffixEnchant) {
  document.getElementById("suffix-select").value = savedSuffixEnchant;
}

  const panel = document.createElement("div");
  panel.className = "item-panel";

  panel.innerHTML = `
    <input type="number" class="prefix-input item-input" value="0">
    <input type="number" class="suffix-input item-input" value="0">
    <button class="apply-btn">Apply</button>
  `;

  document.body.appendChild(panel);
  currentPanel = panel;

  const rect = slot.getBoundingClientRect();
  panel.style.left = rect.right + 8 + "px";
  panel.style.top = rect.top + "px";

  panel.addEventListener("click", e => e.stopPropagation());

  const savedPrefix = Number(localStorage.getItem(slot.dataset.slot + "_prefix") || 0);
  const savedSuffix = Number(localStorage.getItem(slot.dataset.slot + "_suffix") || 0);

  panel.querySelector(".prefix-input").value = savedPrefix;
  panel.querySelector(".suffix-input").value = savedSuffix;

  refreshPanels(slotType, savedPrefix, savedSuffix);

  panel.querySelector(".prefix-input").addEventListener("input", () =>
    handleInputChange(panel, slotType, slot)
  );

  panel.querySelector(".suffix-input").addEventListener("input", () =>
    handleInputChange(panel, slotType, slot)
  );

  panel.querySelector(".apply-btn").onclick = () => {
    const prefix = panel.querySelector(".prefix-input").value.trim();
    const suffix = panel.querySelector(".suffix-input").value.trim();
    slot.textContent = `${prefix} ${suffix}`.trim();
    closeItemPanel();
  };

  document.addEventListener("click", closeItemPanel);
}

function getSelectedEnchant(slotType) {
  const prefixSelect = document.getElementById("prefix-select");
  const suffixSelect = document.getElementById("suffix-select");

  const prefixObj = prefixSelect.value ? JSON.parse(prefixSelect.value) : null;
  const suffixObj = suffixSelect.value ? JSON.parse(suffixSelect.value) : null;

  return { prefixObj, suffixObj };
}

function computeCost(prefixObj, suffixObj, prefixVal, suffixVal) {
  let out = "";

  function section(obj, val, label) {
    if (!obj) return "";

    const minDiff = Number(obj.min) - Number(val);
    const maxDiff = Number(obj.max) - Number(val);

    const priceFormatted = Number(obj.price).toLocaleString();

    let txt = `<b>${obj.name} (${label}) ${priceFormatted} G</b><br>`;

    txt += minDiff > 0
      ? `• ${minDiff} min roll cost ${Math.round(Number(obj.price) / minDiff).toLocaleString()} G per point<br>`
      : `• MIN Roll reached or exceeded<br>`;

    txt += maxDiff > 0
      ? `• ${maxDiff} max roll cost ${Math.round(Number(obj.price) / maxDiff).toLocaleString()} G per point<br>`
      : `• MAX Roll reached or exceeded<br>`;

    return txt + "<br>";
  }

  out += section(prefixObj, prefixVal, "Prefix");
  out += section(suffixObj, suffixVal, "Suffix");

  return out || "Enter values to calculate.";
}
function refreshPanels(slotType, prefixVal, suffixVal) {
  const { prefixObj, suffixObj } = getSelectedEnchant(slotType);
  const html = computeCost(prefixObj, suffixObj, prefixVal, suffixVal);
  document.getElementById("modifier-results").innerHTML = html;
}

function handleInputChange(panel, slotType, slot) {
  const prefixVal = Number(panel.querySelector(".prefix-input").value);
  const suffixVal = Number(panel.querySelector(".suffix-input").value);

  localStorage.setItem(slot.dataset.slot + "_prefix", prefixVal);
  localStorage.setItem(slot.dataset.slot + "_suffix", suffixVal);

  refreshPanels(slotType, prefixVal, suffixVal);
}

document.querySelectorAll(".slot").forEach(slot => {
  slot.addEventListener("click", e => {
    e.stopPropagation();
    openItemPanel(slot);
  });
});

function saveCurrentSet() {
  document.querySelectorAll('.slot').forEach(slot => {
    equipmentSets[activeSet][slot.dataset.slot] = slot.textContent.trim();
  });
  localStorage.setItem("equipmentSets", JSON.stringify(equipmentSets));
}

function loadSet(setNumber) {
  document.querySelectorAll('.slot').forEach(slot => {
    const key = slot.dataset.slot;
    slot.textContent = equipmentSets[setNumber][key] || slot.dataset.slot;
  });
}

document.querySelectorAll('.set-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    saveCurrentSet();

    document.querySelectorAll('.set-btn')
      .forEach(b => b.classList.remove('active'));

    btn.classList.add('active');

    activeSet = Number(btn.dataset.set);
    loadSet(activeSet);

    const firstSlotType = document.querySelector(".slot").classList[1];
    populateModifierDropdowns(firstSlotType, null);

    closeItemPanel();
  });
});

loadSet(1);

function populateModifierDropdowns(type, slotName) {
  const prefixSelect = document.getElementById("prefix-select");
  const suffixSelect = document.getElementById("suffix-select");

  const data = enchantModifierData[type] || { prefix: [], suffix: [] };

  prefixSelect.innerHTML = "";
  suffixSelect.innerHTML = "";

  data.prefix.forEach(p => {
    const opt = document.createElement("option");
    opt.textContent = `${p.name} (${p.min}–${p.max})`;
    opt.value = JSON.stringify(p);
    prefixSelect.appendChild(opt);
  });

  data.suffix.forEach(s => {
    const opt = document.createElement("option");
    opt.textContent = `${s.name} (${s.min}–${s.max})`;
    opt.value = JSON.stringify(s);
    suffixSelect.appendChild(opt);
  });

  // Restore saved enchant selection for THIS slot
  if (slotName) {
    const savedPrefixEnchant = localStorage.getItem(slotName + "_prefixEnchant");
    const savedSuffixEnchant = localStorage.getItem(slotName + "_suffixEnchant");

    if (savedPrefixEnchant) prefixSelect.value = savedPrefixEnchant;
    if (savedSuffixEnchant) suffixSelect.value = savedSuffixEnchant;
  }

  // Refresh math using correct values
  const prefixVal = currentPanel
    ? Number(currentPanel.querySelector(".prefix-input").value)
    : Number(localStorage.getItem(slotName + "_prefix") || 0);

  const suffixVal = currentPanel
    ? Number(currentPanel.querySelector(".suffix-input").value)
    : Number(localStorage.getItem(slotName + "_suffix") || 0);

  refreshPanels(type, prefixVal, suffixVal);
}

document.getElementById("prefix-select").addEventListener("change", () => {
  const prefixSelect = document.getElementById("prefix-select");
  const suffixSelect = document.getElementById("suffix-select");

  localStorage.setItem(lastSlotName + "_prefixEnchant", prefixSelect.value);

  const prefixVal = currentPanel
    ? Number(currentPanel.querySelector(".prefix-input").value)
    : Number(localStorage.getItem(lastSlotName + "_prefix") || 0);

  const suffixVal = currentPanel
    ? Number(currentPanel.querySelector(".suffix-input").value)
    : Number(localStorage.getItem(lastSlotName + "_suffix") || 0);

  refreshPanels(lastSlotType, prefixVal, suffixVal);
});

document.getElementById("suffix-select").addEventListener("change", () => {
  const prefixSelect = document.getElementById("prefix-select");
  const suffixSelect = document.getElementById("suffix-select");

  localStorage.setItem(lastSlotName + "_suffixEnchant", suffixSelect.value);

  const prefixVal = currentPanel
    ? Number(currentPanel.querySelector(".prefix-input").value)
    : Number(localStorage.getItem(lastSlotName + "_prefix") || 0);

  const suffixVal = currentPanel
    ? Number(currentPanel.querySelector(".suffix-input").value)
    : Number(localStorage.getItem(lastSlotName + "_suffix") || 0);

  refreshPanels(lastSlotType, prefixVal, suffixVal);
});


//character information

document.addEventListener("keydown", (e) => {
  // Ignore typing inside inputs or selects
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;

  if (e.key.toLowerCase() === "c") {
    openCharacterPopup();
  }
});

function openCharacterPopup() {
  closeItemPanel(); // reuse your existing close logic

  const panel = document.createElement("div");
  panel.className = "item-panel";

  panel.innerHTML = `
    <h3>Character Info</h3>

    <label>Name:</label>
    <input type="text" id="char-name" class="item-input" value="${localStorage.getItem("char_name") || ""}">

    <label>Level:</label>
    <input type="number" id="char-level" class="item-input" value="${localStorage.getItem("char_level") || 1}">

    <label>Class:</label>
    <input type="text" id="char-class" class="item-input" value="${localStorage.getItem("char_class") || ""}">

    <button id="save-char-btn">Save</button>
    <button id="close-char-btn">Close</button>
  `;

  document.body.appendChild(panel);
  currentPanel = panel;

  panel.style.left = "20px";
  panel.style.top = "20px";

  panel.addEventListener("click", e => e.stopPropagation());

  document.getElementById("save-char-btn").onclick = () => {
    localStorage.setItem("char_name", document.getElementById("char-name").value);
    localStorage.setItem("char_level", document.getElementById("char-level").value);
    localStorage.setItem("char_class", document.getElementById("char-class").value);
    closeItemPanel();
  };

  document.getElementById("close-char-btn").onclick = () => {
    closeItemPanel();
  };
}
