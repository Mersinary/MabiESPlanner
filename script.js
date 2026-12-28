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
    const type = row.type?.trim().toLowerCase();
    const slot = row.slot?.trim().toLowerCase();

    // Only prefix/suffix rows matter
    if (slot !== "prefix" && slot !== "suffix") return;

    // Determine which categories this row applies to
    let categories;
    if (CATEGORY_MAP.hasOwnProperty(type)) {
      categories = CATEGORY_MAP[type];   // e.g. "all equipment" → ["weapon","armor",...]
    } else {
      categories = [type];               // direct category
    }

    // Build the entry object
    const entry = {
      name: row.name,
      min: Number(row.min) || 0,
      max: Number(row.max) || 0,
      damage: row.damage?.trim() || "",
      price: Number(row.price) || 0,
      updated: row.updated || "",
      condition: row.condition || ""
    };

    // Normalize damage type
    const dmg = entry.damage.trim().toLowerCase();

    // Insert into each category
    categories.forEach(cat => {

      // Initialize category if missing
      if (!enchantModifierData[cat]) {
        enchantModifierData[cat] = {
          prefix: { Max: [], MA: [], All: [] },
          suffix: { Max: [], MA: [], All: [] }
        };
      }

      // Push into specific damage bucket
      if (dmg === "max") {
        enchantModifierData[cat][slot].Max.push(entry);
      } else if (dmg === "ma") {
        enchantModifierData[cat][slot].MA.push(entry);
      }

      // Always push into All
      enchantModifierData[cat][slot].All.push(entry);
    });
  });
}

function closeItemPanel(e) {
  if (!currentPanel) return;

  // If clicking inside the panel but NOT the close button, do nothing
  if (e && currentPanel.contains(e.target) && !e.target.closest("#close-char-btn")) {
    return;
  }

  currentPanel.remove();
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
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;

  if (e.key.toLowerCase() === "c") {
    if (currentPanel && currentPanel.dataset.type === "character") {
      closeItemPanel();
    } else {
      openCharacterPopup();
    }
  }
});

function openCharacterPopup() {
  closeItemPanel();

  const panel = document.createElement("div");
  panel.className = "item-panel";
  panel.dataset.type = "character";

  panel.innerHTML = `
    <h3>Character Settings</h3>

    <label>Filter Modifiers:</label>
    <select id="char-filter" class="item-input">
      <option value="">Show All</option>
      <option value="max">MAX Only</option>
      <option value="ma">MA Only</option>
    </select>

    <button id="close-char-btn">Close</button>
  `;

  document.body.appendChild(panel);
  currentPanel = panel;

  panel.style.left = "20px";
  panel.style.top = "20px";

  panel.addEventListener("click", e => e.stopPropagation());

  const saved = localStorage.getItem("char_filter") || "";
  document.getElementById("char-filter").value = saved;

  // Only apply filter if an item slot is selected
  if (lastSlotName) applyModifierFilter(saved);

  document.getElementById("char-filter").addEventListener("change", () => {
    const val = document.getElementById("char-filter").value;
    localStorage.setItem("char_filter", val);

    if (lastSlotName) applyModifierFilter(val);
  });

  document.getElementById("close-char-btn").onclick = () => closeItemPanel();
}

function applyModifierFilter(filter) {
  const prefixSelect = document.getElementById("prefix-select");
  const suffixSelect = document.getElementById("suffix-select");

  if (!prefixSelect || !suffixSelect) return;
  if (!lastSlotName) return;

  // Rebuild dropdowns safely
  populateModifierDropdowns(lastSlotType, lastSlotName);

  const data = enchantModifierData[lastSlotType];
  if (!data) return;

  // Determine which bucket to use
  let bucket = "All";
  if (filter === "max") bucket = "Max";
  if (filter === "ma") bucket = "MA";

  const prefixList = data.prefix[bucket];
  const suffixList = data.suffix[bucket];

  // Clear dropdowns
  prefixSelect.innerHTML = "";
  suffixSelect.innerHTML = "";

  // Populate prefix
  prefixList.forEach(p => {
    const opt = document.createElement("option");
    opt.textContent = `${p.name} (${p.min}–${p.max})`;
    opt.value = JSON.stringify(p);
    prefixSelect.appendChild(opt);
  });

  // Populate suffix
  suffixList.forEach(s => {
    const opt = document.createElement("option");
    opt.textContent = `${s.name} (${s.min}–${s.max})`;
    opt.value = JSON.stringify(s);
    suffixSelect.appendChild(opt);
  });

  // Restore saved selections
  const savedPrefixEnchant = localStorage.getItem(lastSlotName + "_prefixEnchant");
  const savedSuffixEnchant = localStorage.getItem(lastSlotName + "_suffixEnchant");

  if (savedPrefixEnchant) prefixSelect.value = savedPrefixEnchant;
  if (savedSuffixEnchant) suffixSelect.value = savedSuffixEnchant;

  // Refresh panel values
  if (currentPanel && currentPanel.querySelector(".prefix-input")) {
    const prefixVal = Number(currentPanel.querySelector(".prefix-input").value);
    const suffixVal = Number(currentPanel.querySelector(".suffix-input").value);
    refreshPanels(lastSlotType, prefixVal, suffixVal);
  }
}
