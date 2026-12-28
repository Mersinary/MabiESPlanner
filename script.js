/* ======================================================
   GLOBAL STATE
====================================================== */

let lastSlotType = "weapon";
let enchantModifierData = {};
let currentPanel = null;
let activeSet = 1;
let lastSlotName = null;

const equipmentSets = JSON.parse(localStorage.getItem("equipmentSets")) || {
 1: {}, 2: {}, 3: {}, 4: {}
};

/* ======================================================
   LOAD ENCHANT DATA FROM APPS SCRIPT BACKEND
====================================================== */

fetch("https://script.googleusercontent.com/macros/echo?user_content_key=AYwcFuqs8Cjn_X4eJZZltRZNmpcuOnOkYYxDbtvhzRuRMSzGV5VIr0hnP-IMDg7M9thKn_vicbnI9bLWrWJyTJOeg7eJrseUToL0jZpvxyK5B2YstxI9pd9LiOqoSmDjG9wRc6bZj7divLOhmCku47lCJyMAmG87OhZDkHodo11FBXTVW3l9_dqyqSRXjreVeQetnwtCOUhT0Ruiuc-O0892wdYl_RhbKyhtwiW7yDrKyJo5ML43q03eXn8LbkKOyxYe87Af5mH39lYxriHaWs_3MPvidK4PoIdQvii4sM0J&lib=MWmdXRzYlyZKkpiJWh1QQFLZroLrSbNd7&api=enchant")
  .then(r => r.json())
  .then(data => {
    console.log("Enchant data:", data);
    buildModifierData(data);
  });

function buildModifierData(rows) {
  enchantModifierData = rows.reduce((acc, row) => {
    const type = row.type.trim().toLowerCase();
    const slot = row.slot?.trim().toLowerCase();

    if (slot !== "prefix" && slot !== "suffix") return acc;

    const entry = {
      name: row.name,
      min: row.min,
      max: row.max,
      price: row.price,
      condition: row.condition,
      id: row.id,
      updated: row.updated
    };

    function ensure(t) {
      if (!acc[t]) acc[t] = { prefix: [], suffix: [] };
    }

    const allCategories = [
      "weapon","armor","helmet","shoes","gloves","accessory","shield"
    ];

    if (type === "mixed") {
      ["gloves","shoes"].forEach(t => {
        ensure(t);
        acc[t][slot].push(entry);
      });
      return acc;
    }

    if (type === "all equipment") {
      allCategories.forEach(t => {
        ensure(t);
        acc[t][slot].push(entry);
      });
      return acc;
    }

    if (type === "shield") {
      ["shield","weapon"].forEach(t => {
        ensure(t);
        acc[t][slot].push(entry);
      });
      return acc;
    }

    if (type === "instrument") {
      ensure("weapon");
      acc.weapon[slot].push(entry);
      return acc;
    }

    if (type === "murias relic") {
      ensure("murias relic");
      acc["murias relic"][slot].push(entry);
      return acc;
    }

    if (type !== "kitchen") {
      ensure(type);
      acc[type][slot].push(entry);
    }

    return acc;
  }, {});

  populateModifierDropdowns("weapon");
}

/* ======================================================
   POPUP PANEL
====================================================== */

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
  populateModifierDropdowns(slotType);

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

/* ======================================================
   COST CALCULATION
====================================================== */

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

    const minDiff = obj.min - val;
    const maxDiff = obj.max - val;

    let txt = `<b>${obj.name} (${label})</b><br>`;

    txt += minDiff > 0
      ? `• Need ${minDiff} to reach MIN → Cost/point: ${(obj.price / minDiff).toFixed(2)}<br>`
      : `• MIN reached or exceeded<br>`;

    txt += maxDiff > 0
      ? `• Need ${maxDiff} to reach MAX → Cost/point: ${(obj.price / maxDiff).toFixed(2)}<br>`
      : `• MAX reached or exceeded<br>`;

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

/* ======================================================
   SLOT CLICK
====================================================== */

document.querySelectorAll(".slot").forEach(slot => {
  slot.addEventListener("click", e => {
    e.stopPropagation();
    openItemPanel(slot);
  });
});

/* ======================================================
   SET SAVING / LOADING
====================================================== */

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
    populateModifierDropdowns(firstSlotType);

    closeItemPanel();
  });
});

loadSet(1);

/* ======================================================
   MODIFIER DROPDOWNS
====================================================== */

function populateModifierDropdowns(type) {
  const prefixSelect = document.getElementById("prefix-select");
  const suffixSelect = document.getElementById("suffix-select");

  const data = enchantModifierData[type] || { prefix: [], suffix: [] };

  prefixSelect.innerHTML = "";
  suffixSelect.innerHTML = "";

  data.prefix.forEach(p => {
    const opt = document.createElement("option");
    opt.textContent = p.name;
    opt.value = JSON.stringify(p);
    prefixSelect.appendChild(opt);
  });

  data.suffix.forEach(s => {
    const opt = document.createElement("option");
    opt.textContent = s.name;
    opt.value = JSON.stringify(s);
    suffixSelect.appendChild(opt);
  });

  const prefixVal = currentPanel ? Number(currentPanel.querySelector(".prefix-input").value) : 0;
  const suffixVal = currentPanel ? Number(currentPanel.querySelector(".suffix-input").value) : 0;

  refreshPanels(type, prefixVal, suffixVal);
}

document.getElementById("prefix-select").addEventListener("change", () => {
  const prefixVal = currentPanel ? Number(currentPanel.querySelector(".prefix-input").value) : 0;
  const suffixVal = currentPanel ? Number(currentPanel.querySelector(".suffix-input").value) : 0;
  refreshPanels(lastSlotType, prefixVal, suffixVal);
});

document.getElementById("suffix-select").addEventListener("change", () => {
  const prefixVal = currentPanel ? Number(currentPanel.querySelector(".prefix-input").value) : 0;
  const suffixVal = currentPanel ? Number(currentPanel.querySelector(".suffix-input").value) : 0;
  refreshPanels(lastSlotType, prefixVal, suffixVal);
});
