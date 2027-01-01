let lastSlotType = "weapon";
let enchantModifierData = {};
let currentPanel = null;
let activeSet = 1;
let lastSlotName = null;

const slotKey = (slot, field) => `set${activeSet}_${slot}_${field}`;

const equipmentSets = JSON.parse(localStorage.getItem("equipmentSets")) || {
 1: {}, 2: {}, 3: {}, 4: {}
 };

function categoriesFor(type = "") {
  if (type === "all equipment" || type === "all")
    return ["weapon","armor","helmet","shoes","gloves","accessory"];
  const cats = type.split(",").map(t => t.trim()).filter(Boolean).map(t => {
    if (/armor|clothing/.test(t)) return "armor";
    if (/helmet|headgear/.test(t)) return "helmet";
    if (/shoes|footwear/.test(t)) return "shoes";
    if (/gloves|handgear/.test(t)) return "gloves";
    if (/accessor/.test(t)) return "accessory";
    if (t === "murias relic") return "murias";
    if (t === "wings") return "robe";
    if (t === "kitchen") return null;
    return "weapon"; // any other name is a weapon type
  });
  return [...new Set(cats.filter(Boolean))];
}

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
const categories = categoriesFor(type);

    // Build the entry object
    const entry = {
      name: row.name,
      onto: type,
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

  // Using the Enchant panel shouldn't close the popup
  if (e && e.target.closest(".modifier-panel")) return;

  // Clicks inside the popup only close it via the Close button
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


  const panel = document.createElement("div");
  panel.className = "item-panel";

    const isRelic = slotType === "murias";
    const isFury = JSON.parse(localStorage.getItem("char_info") || "{}").arcana === "Fury Fighter";
    const slotName = slot.dataset.slot;

  panel.innerHTML = `

  ${slot.dataset.slot === "mainhand" ? `
  <label>Weapon</label>
  <select class="weapon-pick item-input">
    <option value="">None</option>
    ${WEAPON_NAMES.map(n => `<option>${n}</option>`).join("")}
  </select>
` : ""}
${isFury && slotName === "mainhand" ? `
  <label>Erg Combo Damage %</label>
  <input type="number" class="combo-input item-input">
` : ""}

    <label>Prefix</label>
    <input type="number" class="prefix-input item-input" value="0">

    <label>Suffix</label>
    <input type="number" class="suffix-input item-input" value="0">

    ${!isRelic ? `
      <label>Holy Water</label>
      <select class="water-type item-input">
        <option value="damage">Damage</option>
        <option value="crit">Crit Damage</option>
      </select>
      <input type="number" class="water-input item-input" value="0">
    ` : ""}

    <button class="apply-btn">Apply</button>
  `;

  document.body.appendChild(panel);
  currentPanel = panel;
  addReforgeRows(panel, slot.dataset.slot);

  const comboInput = panel.querySelector(".combo-input");
if (comboInput) {
  const key = slotKey(slotName, "combo");
  comboInput.value = localStorage.getItem(key) || "0";
  comboInput.addEventListener("input", () => localStorage.setItem(key, comboInput.value));
}

const pick = panel.querySelector(".weapon-pick");
if (pick) {
  const key = slotKey("mainhand", "weaponName");
  pick.value = localStorage.getItem(key) || "";
  pick.addEventListener("input", () => localStorage.setItem(key, pick.value));
}


  const rect = slot.getBoundingClientRect();
  panel.style.left = rect.right + 8 + "px";
  panel.style.top = rect.top + "px";

  panel.addEventListener("click", e => e.stopPropagation());

  const savedPrefix = Number(localStorage.getItem(slotKey(slot.dataset.slot, "prefix")) || 0);
  const savedSuffix = Number(localStorage.getItem(slotKey(slot.dataset.slot, "suffix")) || 0);

  panel.querySelector(".prefix-input").value = savedPrefix;
  panel.querySelector(".suffix-input").value = savedSuffix;

  const waterType = panel.querySelector(".water-type");
  const waterInput = panel.querySelector(".water-input");

  if (waterType && waterInput) {
    const typeKey = slotKey(slot.dataset.slot, "waterType");
    const valueKey = slotKey(slot.dataset.slot, "waterValue");

    waterType.value = localStorage.getItem(typeKey) || "damage";
    waterInput.value = localStorage.getItem(valueKey) || 0;

    waterType.addEventListener("change", () =>
      localStorage.setItem(typeKey, waterType.value)
    );
    waterInput.addEventListener("input", () =>
      localStorage.setItem(valueKey, waterInput.value)
    );
  }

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

  localStorage.setItem(slotKey(slot.dataset.slot, "prefix"), prefixVal);
  localStorage.setItem(slotKey(slot.dataset.slot, "suffix"), suffixVal);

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

    closeItemPanel();
    populateModifierDropdowns(lastSlotType, lastSlotName);

  });
});

loadSet(1);

const fitsKnuckle = e =>
  ["weapon", "weapons", "two-handed weapons", "all", "all equipment"].includes(e.onto) ||
  (e.onto?.includes("knuckle") && !e.onto.includes("mana knuckle"));

function populateModifierDropdowns(type, slotName) {
  const prefixSelect = document.getElementById("prefix-select");
  const suffixSelect = document.getElementById("suffix-select");

  // If item panel is not open, do nothing
  if (!prefixSelect || !suffixSelect) return;

  const data = enchantModifierData[type];
  if (!data) {
  prefixSelect.innerHTML = "";
  suffixSelect.innerHTML = "";
  document.getElementById("modifier-results").innerHTML = "No enchants for this slot.";
  return;
}

  const showAll = localStorage.getItem("show_all") === "1";
  const arcana = JSON.parse(localStorage.getItem("char_info") || "{}").arcana;
  const bucket = !showAll && arcana === "Fury Fighter" ? "Max" : "All";

  let prefixList = data.prefix[bucket];
  let suffixList = data.suffix[bucket];

  if (!showAll && slotName === "mainhand" && arcana === "Fury Fighter") {
    prefixList = prefixList.filter(fitsKnuckle);
    suffixList = suffixList.filter(fitsKnuckle);
  }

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

  // Restore saved enchant selection for THIS slot
  if (slotName) {
    const savedPrefixEnchant = localStorage.getItem(slotKey(slotName, "prefixEnchant"));
    const savedSuffixEnchant = localStorage.getItem(slotKey(slotName, "suffixEnchant"));

    if (savedPrefixEnchant) prefixSelect.value = savedPrefixEnchant;
    if (savedSuffixEnchant) suffixSelect.value = savedSuffixEnchant;
  }

  // Refresh math using correct values
  const prefixInput = currentPanel?.querySelector(".prefix-input");
const suffixInput = currentPanel?.querySelector(".suffix-input");

const prefixVal = Number(prefixInput ? prefixInput.value : localStorage.getItem(slotKey(slotName, "prefix")) || 0);
const suffixVal = Number(suffixInput ? suffixInput.value : localStorage.getItem(slotKey(slotName, "suffix")) || 0);

  refreshPanels(type, prefixVal, suffixVal);
}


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

const ARCANA = ["Elemental Knight", "St Bard", "Alchemic Stinger", "Dark Mage",
  "Sacred Guard", "Blast Lancer", "Forbidden Alchemist", "Barrier",
  "Melodic Puppeteer", "Fury Fighter"];

const GM_TITLES = []; // add names later, e.g. ["Grandmaster Archer"]

function openCharacterPopup() {
  closeItemPanel();

  const info = JSON.parse(localStorage.getItem("char_info") || "{}");

  const field = (key, label, type = "number") => {
    const pair = `<label>${label}</label><input type="${type}" class="item-input" data-key="${key}">`;
    return ['matk','fire','water','wind','earth'].includes(key)
      ? `<div class="char-stat-row" data-stat-row="${key}">${pair}</div>` : pair;
  };

  const dropdown = (key, label, list) => `
    <label>${label}</label>
    <select class="item-input" data-key="${key}">
      <option value="">None</option>
      ${list.map(x => `<option>${x}</option>`).join("")}
    </select>`;

  const panel = document.createElement("div");
  panel.className = "item-panel char-panel";
  panel.dataset.type = "character";

  panel.innerHTML = `
    <h3>Character Info</h3>

    <div class="char-grid">
      ${field("title1", "1st Title", "text")}
      ${field("title2", "2nd Title", "text")}
      ${dropdown("transform", "Transformation", ["Fury of Connous", "Daemon of Physis", "Sword of Order"])}
      ${dropdown("gmTitle", "Grandmaster Title", GM_TITLES)}
      ${dropdown("arcana", "Arcana Talent", ARCANA)}
    </div>

    <div class="char-columns">
      <div>
        <h4>Stats</h4>
        <div class="char-grid">
          ${field("str", "STR")}
          ${field("int", "INT")}
          ${field("dex", "DEX")}
          ${field("will", "Will")}
          ${field("luck", "Luck")}
        </div>
        <h4>Defenses</h4>
        <div class="char-grid">
          ${field("def", "Defense")}
          ${field("prot", "Protection")}
          ${field("mdef", "Magic Def.")}
          ${field("mprot", "Magic Prot.")}
        </div>
      </div>
      <div>
        <h4>Damage</h4>
        <div class="char-grid">
          ${field("dmgMax", "Max Damage")}
          ${field("matk", "Magic Attack")}
          ${field("fire", "Alch. Fire")}
          ${field("water", "Alch. Water")}
          ${field("wind", "Alch. Wind")}
          ${field("earth", "Alch. Earth")}
          ${field("critDmg", "Critical Damage")}
          ${field("balance", "Balance")}
          ${field("pierce", "Pierce")}
          ${field("bonus", "Bonus Damage %")}
          ${dropdown("vip", "VIP", ["Yes"])}
        </div>
      </div>
    </div>

    <button id="close-char-btn">Close</button>
  `;

  document.body.appendChild(panel);
  currentPanel = panel;
  panel.addEventListener("click", e => e.stopPropagation());

    // Fury Fighter keeps unrelated stats saved, but hides their inputs.
    function updateFuryFields() {
      const fury = panel.querySelector('[data-key="arcana"]')?.value === 'Fury Fighter';
      for (const key of ['matk','fire','water','wind','earth']) {
        const input = panel.querySelector(`[data-key="${key}"]`);
        if (!input) continue;
        const row = input.closest('.char-stat-row');
        if (row) row.hidden = fury;
        else {
          input.hidden = fury;
          const label = input.previousElementSibling;
          if (label?.tagName === 'LABEL') label.hidden = fury;
        }
      }
    }
    const arcanaSelect = panel.querySelector('[data-key="arcana"]');
    const awakeningButton = document.createElement('button');
    awakeningButton.type = 'button';
    awakeningButton.id = 'open-awakening';
    awakeningButton.textContent = 'Awakening';
    awakeningButton.title = 'Configure Arcana Awakening level';
    awakeningButton.addEventListener('click', openAwakeningPopup);
    const arcanaActions = document.createElement('div');
    arcanaActions.className = 'arcana-actions';
    arcanaSelect.replaceWith(arcanaActions);
    arcanaActions.append(arcanaSelect, awakeningButton);
    panel.querySelectorAll("[data-key]").forEach(el => {
    el.value = info[el.dataset.key] || "";
    el.addEventListener("input", () => {
      info[el.dataset.key] = el.value;
      localStorage.setItem("char_info", JSON.stringify(info));
        if(el.dataset.key === "arcana") updateFuryFields();
        drawDebuffs(); renderSkills();
    });
  });

    updateFuryFields();
    panel.querySelector("#close-char-btn").onclick = () => closeItemPanel();
}

  // Rune definitions and three-rune synergies from Nexon's Part 1 patch notes.
  const SPECIAL_RUNES = ['Beithe','Fearn','Nin','Luis','Sail'];
  const REGULAR_RUNES = ['Ailm','Cert','Coll','Dair','Ebhadh','Edad','Emancholl','Gort','Gétal','Idad','Iphin','Muin','Onn','Peithe','Ruis','Straiph','Tinne','Uilleand','Óir','Úath','Úr'];
  const RUNE_GRADES = {Fine:1,Exquisite:2,Masterwork:3};
  const RUNE_SYNERGIES = {
    'Elemental Knight': [
      ['Dynavolt Smash: Thunderblade',['Beithe','Coll','Cert']],
      ['Blazing Assault Slash: Full Combustion',['Nin','Ruis','Úr']]],
    'Harmonic Saint': [
      ['Pulse of Purification: Resonance',['Sail','Óir','Peithe']],
      ['Resonant Litany: Earsplitter',['Nin','Tinne','Muin']]],
    'Dark Diviner': [
      ['Polar Vortex: Hoarfrost',['Beithe','Straiph','Uilleand']],
      ['Shadow Flare: Purgation',['Luis','Úath','Onn']]],
    'Alchemic Sharpshooter': [
      ['Tri-Assault: Concurrence',['Fearn','Idad','Ebhadh']],
      ['Aqua Volley: Torrent',['Sail','Dair','Edad']]],
    'Sacred Guardian': [
      ['Zealous Conviction: Enforcer',['Luis','Tinne','Onn']],
      ['Rend Armor: Bulwark',['Sail','Gort','Idad']]],
    'Explosive Vanguard': [
      ['Drill Charge: Whirlwind',['Nin','Dair','Peithe']],
      ['Dreadnought Burst: Detonator',['Beithe','Edad','Ebhadh']]],
    'Arsenal Gunner': [
      ['Heavy Artillery: Bombardment',['Fearn','Gort','Óir']],
      ['Detonation: Lock On',['Beithe','Úath','Iphin']]],
    'Forbidden Alchemist': [
      ['Fangs of Stone: Compression',['Sail','Ailm','Ebhadh']],
      ['Chemical Carnival: Backdraft',['Luis','Coll','Úr']]],
    'Melodic Puppeteer': [
      ['Cutting Chorus: Crescendo',['Luis','Gétal','Straiph']],
      ['Downbeat Drop: Ensemble',['Fearn','Muin','Iphin']]],
    'Blazing Brawler': [
      ['Piercing Gale: Charge',['Nin','Ailm','Emancholl']],
      ['Radiant Storm: Pinnacle',['Fearn','Cert','Uilleand']]]
  };
  // Local project calls Blazing Brawler "Fury Fighter".
  RUNE_SYNERGIES['Fury Fighter'] = RUNE_SYNERGIES['Blazing Brawler'];
  function findRuneSynergies(arcana,runes) {
    const equipped=runes.filter(r=>r.name && RUNE_GRADES[r.grade]);
    return (RUNE_SYNERGIES[arcana]||[]).flatMap(([name,required])=>{
      const chosen=required.map(n=>equipped.find(r=>r.name===n));
      if(chosen.some(r=>!r))return [];
      return [{name,required,gradeTotal:chosen.reduce((sum,r)=>sum+RUNE_GRADES[r.grade],0)}];
    });
  }
  // Rune data is saved independently for each Arcana. Rune effects are not calculated yet.
  function openAwakeningPopup() {
    document.querySelector('.awakening-overlay')?.remove();
    const arcana = JSON.parse(localStorage.getItem('char_info') || '{}').arcana || 'Unselected';
    const key = `mabi_awakening_runes_${arcana}`;
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key) || '[]'); } catch { saved = []; }
    const runes = Array.from({length:5},(_,i)=>({name:String(saved[i]?.name||''),grade:SPECIAL_RUNES.includes(saved[i]?.name)?'Masterwork':(RUNE_GRADES[saved[i]?.grade]?saved[i].grade:'Fine'),lines:Array.from({length:3},(_,j)=>String(saved[i]?.lines?.[j]||''))}));
    const overlay=document.createElement('div');overlay.className='awakening-overlay';
    const modal=document.createElement('section');modal.className='awakening-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
    const title=document.createElement('h2');title.textContent='Arcana Awakening';modal.append(title);
    const caption=document.createElement('p');caption.textContent=`${arcana} • Choose rune names and rarity. Lines unlock by grade.`;modal.append(caption);
    const levelLabel=document.createElement('label');levelLabel.textContent='Awakening level (0–50)';
    const levelSelect=document.createElement('select');levelSelect.className='awakening-level';
    for(let i=0;i<=50;i++){const opt=document.createElement('option');opt.value=i;opt.textContent=`Level ${i}`;levelSelect.append(opt)}
    levelSelect.value=awakeningLevel();levelLabel.append(levelSelect);modal.append(levelLabel);
    const bonus=document.createElement('p');bonus.className='awakening-bonus';
    const updateBonus=()=>bonus.textContent=`Arcana base bonus: +${(Number(levelSelect.value)*.1).toFixed(1)}%`;
    levelSelect.addEventListener('change',updateBonus);updateBonus();modal.append(bonus);
    const ring=document.createElement('div');ring.className='rune-ring';
    const center=document.createElement('div');center.className='rune-center';center.textContent='?';ring.append(center);
    const matchInfo=document.createElement('p');matchInfo.className='rune-match';
    const updateMatch=()=>{
      const matched=findRuneSynergies(arcana,runes);
      matchInfo.textContent=matched.length
        ? matched.map(m=>`${m.name}: Active · rarity total ${m.gradeTotal}/9 (strength pending)`).join(' | ')
        : 'No Arcana synergy active. Equip the three required rune names.';
      center.textContent=matched.length?'✓':'?';
    };
    const editSlot=index=>{
      const editor=document.createElement('div');editor.className='rune-editor';
      const head=document.createElement('h3');head.textContent=`Rune slot ${index+1}`;editor.append(head);
      const nameLabel=document.createElement('label');nameLabel.textContent='Rune name';
      const nameInput=document.createElement('select');
      for(const name of ['',...SPECIAL_RUNES,...REGULAR_RUNES]){
        const option=document.createElement('option');option.value=name;option.textContent=name||'Select a rune';nameInput.append(option);
      }
      nameInput.value=runes[index].name;nameLabel.append(nameInput);editor.append(nameLabel);
      const gradeLabel=document.createElement('label');gradeLabel.textContent='Rarity';
      const gradeInput=document.createElement('select');
      for(const grade of Object.keys(RUNE_GRADES)){
        const option=document.createElement('option');option.value=grade;option.textContent=`${grade} (grade ${RUNE_GRADES[grade]})`;gradeInput.append(option);
      }
      const updateGrade=()=>{
        const special=SPECIAL_RUNES.includes(nameInput.value);
        if(special)gradeInput.value='Masterwork';
        gradeInput.disabled=special;
        gradeLabel.title=special?'Special runes are Masterwork only':'';
        const max=RUNE_GRADES[gradeInput.value];
        lines.forEach((input,i)=>{
          input.closest('label').hidden=i>=max;
          if(i>=max)input.value='';
        });
      };
      gradeInput.value=runes[index].grade;gradeLabel.append(gradeInput);editor.append(gradeLabel);
      const lines=[];
      for(let j=0;j<3;j++){
        const l=document.createElement('label');l.textContent=`Rune line ${j+1}`;
        const input=document.createElement('input');input.type='text';input.maxLength=100;input.placeholder='Modifier name / level (placeholder)';input.value=runes[index].lines[j];l.append(input);editor.append(l);lines.push(input);
      }
      nameInput.addEventListener('change',updateGrade);gradeInput.addEventListener('change',updateGrade);updateGrade();
      const actions=document.createElement('div');actions.className='rune-editor-actions';
      const apply=document.createElement('button');apply.type='button';apply.textContent='Apply';
      apply.onclick=()=>{runes[index]={name:nameInput.value,grade:gradeInput.value,lines:lines.map(el=>el.value.trim())};editor.remove();renderSlots();updateMatch()};
      const clear=document.createElement('button');clear.type='button';clear.textContent='Clear slot';clear.onclick=()=>{runes[index]={name:'',grade:'Fine',lines:['','','']};editor.remove();renderSlots();updateMatch()};
      const back=document.createElement('button');back.type='button';back.textContent='Cancel';back.onclick=()=>editor.remove();
      actions.append(apply,clear,back);editor.append(actions);modal.append(editor);nameInput.focus();
    };
    const slots=[];
    for(let i=0;i<5;i++){
      const button=document.createElement('button');button.type='button';button.className=`rune-slot rune-slot-${i}`;
      button.setAttribute('aria-label',`Edit rune slot ${i+1}`);button.onclick=()=>{modal.querySelector('.rune-editor')?.remove();editSlot(i)};
      ring.append(button);slots.push(button);
    }
    const renderSlots=()=>slots.forEach((button,i)=>{button.textContent=runes[i].name?`${runes[i].name} · ${runes[i].grade}`:'+';button.title=runes[i].name||`Add rune ${i+1}`;button.classList.toggle('filled',Boolean(runes[i].name))});
    renderSlots();updateMatch();modal.append(ring,matchInfo);
    const actions=document.createElement('div');actions.className='awakening-actions';
    const save=document.createElement('button');save.type='button';save.textContent='Save Awakening';
    save.onclick=()=>{localStorage.setItem('awakening_level',levelSelect.value);localStorage.setItem(key,JSON.stringify(runes));overlay.remove();renderSkills()};
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>overlay.remove();
    actions.append(save,cancel);modal.append(actions);overlay.append(modal);document.body.append(overlay);
    overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});
  }
function applyModifierFilter() {
  if (lastSlotName) populateModifierDropdowns(lastSlotType, lastSlotName);
}

 ["prefix", "suffix"].forEach(kind => {
  document.getElementById(kind + "-select").addEventListener("change", e => {
    if (!lastSlotName) return;
    localStorage.setItem(slotKey(lastSlotName, `${kind}Enchant`), e.target.value);

    const saved = k => Number(localStorage.getItem(slotKey(lastSlotName, k)) || 0);
    refreshPanels(lastSlotType, saved("prefix"), saved("suffix"));
  });
});


const showAllBtn = document.getElementById("show-all");
const isShowAll = () => localStorage.getItem("show_all") === "1";

showAllBtn.classList.toggle("active", isShowAll());
showAllBtn.addEventListener("click", () => {
  localStorage.setItem("show_all", isShowAll() ? "0" : "1");
  showAllBtn.classList.toggle("active", isShowAll());
  applyModifierFilter();
});

// Edit these later
const COMBAT = {
  enemyProt: 0,   // 0.2 = 20% protection
  enemyDef: 0,    // flat
  setEffect: 1,
  additional: 1,
  combo: 1        // only skills starting "Combo:"
 };

 // same group = only the highest counts
const BUFFS = [
 {id:'deathMark',name:'Death Mark',pct:53},
 {id:'supportShot',name:'Support Shot',pct:48},
 {id:'conjunction',name:'Conjunction Boosted Dmg',pct:45},
 {id:'rageImpact',name:'Rage Impact',pct:15},
 {id:'absFury',name:'Absolute Fury',pct:15},
 {id:'hangedMan',name:'Hanged Man',pct:3.8},
 {id:'pet',name:'Foxyquin/Whale/Bunbun',pct:10},
 {id:'phantasm',name:'Phantasmal Sight',pct:3},
 {id:'exploit',name:'Exploit Weakness',pct:15},
 {id:'fateweaver',name:'Fateweaver 5',pct:3}
];
const activeBuffs = () => {try{return JSON.parse(localStorage.getItem('buffs')||'[]')}catch{return []}};
const effectConfigKey = 'mabi_effect_settings';
const getEffectSettings = () => {try{return JSON.parse(localStorage.getItem(effectConfigKey)||'{}')}catch{return {}}};
const effectSettings = getEffectSettings();
const currentArcana = () => {try{return JSON.parse(localStorage.getItem('char_info')||'{}').arcana}catch{return ''}};
const available = id => id !== 'rageImpact' || currentArcana() !== 'Fury Fighter';
const enabled = id => available(id) && activeBuffs().includes(id);
const level = (id,key,max) => Math.max(0,Math.min(max,Number(effectSettings[id]?.[key])||0));
const setOn = id => Number(effectSettings[id]?.set) === 1;
function effectPct(b) {
 switch(b.id) {
 case 'deathMark': return 53 + 3*Number(setOn(b.id)) + .25*level(b.id,'reforge',20);
 case 'supportShot': return (48+.3*level(b.id,'glyph',10))*(1+.15*Number(setOn(b.id)));
 case 'rageImpact': return 15+2*Number(setOn(b.id))+.3*level(b.id,'glyph',10);
 case 'absFury': return 15; // Second-title bonus pending confirmed value
 case 'pet': return effectSettings.pet?.variant==='bunbun'?15:10;
 case 'phantasm': return 3 + .4*level(b.id,'level',5);
 default: return b.pct;
 }
}
function effectivePiercing(info) {return Number(info.pierce||0)+(enabled('exploit')?1:0)}
function additionalMultiplier() {
 const pct = id => enabled(id)?effectPct(BUFFS.find(b=>b.id===id))/100:0;
 return (1+Math.max(pct('deathMark'),pct('supportShot'),pct('conjunction')))
  *(1+Math.max(pct('rageImpact'),pct('absFury')))
  *(1+pct('hangedMan'))*(1+pct('pet'))*(1+pct('phantasm'))
  *(1+pct('exploit'));
}
function applyAdditional(x) {
 const fate=enabled('fateweaver')?Math.min(100,x*.03):0;
 return x*COMBAT.additional*additionalMultiplier()+fate;
}
// per = value per level. max includes the 21–25 column
const R = (id, name, slots, max, per, affects, extra = {}) =>
  ({ id, name, slots, max, per, affects, ...extra });
const FF = { arcana: "Fury Fighter" };
const WPN = ["mainhand"];

const REFORGES = [
  R("comboMastery", "Combo Mastery", ["gloves"], 13, 1, "combo", FF),
  R("knuckleMastery", "Knuckle Mastery", ["gloves"], 25, 1, "damage", FF),
  R("chargingStrike", "Charging Strike", WPN, 25, 3, "charging-strike", FF),
  R("pummel", "Pummel", WPN, 25, 9, "pummel", FF),
  R("dropKick", "Drop Kick", ["shoes"], 25, 9, "drop-kick", FF),
  R("somersault", "Somersault Kick", ["shoes"], 25, 6, "somersault-kick", FF),
  R("focusedFist", "Focused Fist", ["body"], 25, 3, "focused-fist", FF),
  R("uppercut", "Spinning Uppercut", ["body"], 25, 6, "spinning-uppercut", FF),
  R("wpnMax", "Max Damage", WPN, 25, 2, "damage"),
  R("accMax", "Max Damage", ["accessory1", "accessory2"], 4, 2, "damage"),
  R("connous", "Fury of Connous", WPN, 25, 2, "damage", { transform: "Fury of Connous" }),
  R("physis", "Daemon of Physis", WPN, 25, 2, "damage", { transform: "Daemon of Physis" }),
  R("order", "Sword of Order", WPN, 25, 4, "damage", { transform: "Sword of Order" })
];

const loadRows = slot =>
  JSON.parse(localStorage.getItem(slotKey(slot, "reforges")) || "[{},{},{}]");

function reforgeTotal(affects, info) {
  let total = 0;
  document.querySelectorAll(".slot").forEach(el => {
    const slot = el.dataset.slot;
    loadRows(slot).forEach(row => {
      const r = REFORGES.find(x => x.id === row.id && x.slots.includes(slot));
      if (!r || r.affects !== affects) return;
      if (r.arcana && r.arcana !== info.arcana) return;
      if (r.transform && r.transform !== info.transform) return;
      total += r.per * Math.min(Number(row.lv || 0), r.max);
    });
  });
  return total;
}

function addReforgeRows(panel, slot) {
  const info = JSON.parse(localStorage.getItem("char_info") || "{}");
  const list = REFORGES.filter(r =>
    r.slots.includes(slot) && (!r.arcana || r.arcana === info.arcana));
  if (!list.length) return;

  const rows = loadRows(slot);
  const box = document.createElement("div");
  panel.querySelector(".apply-btn").before(box);

  const draw = () => {
    box.innerHTML = "<label>Reforges (type, level)</label>" + rows.map((row, i) => `
      <div class="reforge-row">
        <select class="item-input" data-i="${i}" data-f="id">
          <option value="">None</option>
          ${list.map(r => `<option value="${r.id}"
            ${row.id === r.id ? "selected" : ""}
            ${rows.some((o, j) => j !== i && o.id === r.id) ? "disabled" : ""}
            >${r.name}</option>`).join("")}
        </select>
        <input type="number" class="item-input" data-i="${i}" data-f="lv"
          min="0" max="25" value="${row.lv || ""}">
      </div>`).join("");
  };

  box.addEventListener("input", e => {
    const { i, f } = e.target.dataset;
    rows[i][f] = e.target.value;
    localStorage.setItem(slotKey(slot, "reforges"), JSON.stringify(rows));
    if (f === "id") draw();
  });
  draw();
}

// mod = base skill modifier %. Placeholders for now
// mod = base skill modifier %. Change each 100 to the real value
const SKILLS = {
  "Fury Fighter": [
    { name: "Normal Attack", icon: "normal-attack", mod: 100 },
    { name: "Combo: Charging Strike", icon: "charging-strike", mod: 460 },
    { name: "Combo: Focused Fist", icon: "focused-fist", mod: 400, charge: 1.75 },
    { name: "Combo: Spinning Uppercut", icon: "spinning-uppercut", mod: 690 },
    { name: "Combo: Somersault Kick", icon: "somersault-kick", mod: 700 },
    { name: "Combo: Drop Kick", icon: "drop-kick", mod: 800 },
    { name: "Combo: Pummel", icon: "pummel", mod: 1000 }
  ]
};

const CYCLONE_HITS = 3;       // change if needed

// each hit: [base %, share of the borrowed skill]
const ARCANA_SKILLS = {
  "Fury Fighter": [
    { name: "Ignite: Flurry of Fists", icon: "flurry-of-fists", add: "charging-strike", hits: [[500, 0], [500, 0], [500, 0], [500, 1]] },
    { name: "Ignite: Cyclone Drive", icon: "cyclone-drive", add: "somersault-kick", hits: Array(CYCLONE_HITS).fill([300, 1]) },
    { name: "Ignite: Hammerblow", icon: "hammerblow", add: "pummel", hits: [[500, 1]] },
    { name: "Piercing Gale", icon: "piercing-gale", add: "focused-fist", hits: [[1300, 1]] },
    { name: "Earthshaker", icon: "earthshaker", add: "drop-kick", hits: [[650, 0.7]] },
    { name: "Radiant Storm", icon: "radiant-storm", add: "spinning-uppercut", hits: [[1000, 1.5], [1000, 1.5], [1500, 1.5]] }
  ]
};

const WEAPON_NAMES = ["Perseus", "Nightbringer", "Soul Liberator"];
const WEAPONS = {
  "Fury Fighter": {
    "Perseus": { wbd: 56, combo: 65, skill: { pummel: 1.8 } },
    "Nightbringer": { wbd: 84, combo: 70, skill: { pummel: 1.8, "drop-kick": 1.15 } },
    "Soul Liberator": { wbd: 112, combo: 80, skill: { pummel: 1.8, "drop-kick": 1.15 } }
  }
};

// Bonus damage sources are additive percentages, not separate multipliers.
const BONUS_SOURCES = [
 {id:'bonusConjunction',name:'Conjunction',pct:3},
 {id:'spiritAnalysis',name:'Spirit: Analysis',pct:10},
 {id:'spiritEnrage',name:'Spirit: Enrage',pct:10},
 {id:'ladeca',name:'Ladeca',pct:5},
 {id:'keenEye',name:"Cwn Annwn's Keen Eye",pct:3},
 {id:'spiritAwakening',name:'Spirit Awakening',pct:25}
];
const bonusActive = () => {try{return JSON.parse(localStorage.getItem('mabi_bonus_active')||'[]')}catch{return []}};
const bonusSettings = (()=>{try{return JSON.parse(localStorage.getItem('mabi_bonus_settings')||'{}')}catch{return {}}})();
const bonusPct = id => id==='bonusConjunction' ? Math.max(0,Number(bonusSettings.conjunction ?? 3)) : BONUS_SOURCES.find(x=>x.id===id)?.pct||0;
const bonusTotals = (info,critical=false) => {
 const base=Number(info.bonus)||0;
 const on=id=>bonusActive().includes(id)?bonusPct(id):0;
 const shared=on('bonusConjunction')+(critical?on('keenEye'):0);
 const talent=base+shared+on('spiritAnalysis')+on('spiritEnrage')+on('ladeca')+on('spiritAwakening');
 const arcana=base+shared;
 return {talent,arcana};
};
const awakeningLevel=()=>Math.max(0,Math.min(50,Number(localStorage.getItem('awakening_level'))||0));
function renderSkills() {
  const info = JSON.parse(localStorage.getItem("char_info") || "{}");
  const num = key => Number(localStorage.getItem(key) || 0);

  const damage = Number(info.dmgMax || 0) + reforgeTotal("damage", info);
  const crit = info.critDmg ? Number(info.critDmg) / 100 : 1;
  const wep = WEAPONS[info.arcana]?.[localStorage.getItem(slotKey("mainhand", "weaponName"))] || {};
  const weapon = 1 + (wep.wbd || 0) / 100;
  const mastery = info.arcana === "Fury Fighter" ? 70 : 0;
  const comboPct = mastery + (wep.combo || 0) +
  num(slotKey("mainhand", "combo")) +
  reforgeTotal("combo", info);
  const fury = info.arcana === "Fury Fighter" ? Number(localStorage.getItem("fury_level") || 0) : 0;
  const furyBonus = [0,2,10][fury] || 0;
  const bonusFor = critical => bonusTotals(info,critical);
  const vip = info.vip === "Yes" ? 1.01 : 1;


  const cards = (SKILLS[info.arcana] || []).map(skill => {
    const combo = skill.name.startsWith("Combo:") ? 1 + comboPct / 100 : 1;

const calc = critMult => {
  const hit = damage * ((skill.mod + reforgeTotal(skill.icon, info)) / 100) * critMult * (1 - COMBAT.enemyProt);
  const total = applyAdditional(Math.max(0, hit - COMBAT.enemyDef) *
  COMBAT.setEffect * (wep.skill?.[skill.icon] || 1) * (skill.charge || 1)) *
  combo * weapon * (1+(bonusFor(critMult!==1).talent+furyBonus)/100) * vip;
  return Math.max(1, Math.floor(total)).toLocaleString();
};

    return `<div class="skill-card">
      <img src="icons/${skill.icon}.png" alt="">
      <div><b>${skill.name}</b><br>
      Normal: ${calc(1)}<br>
      Crit: ${calc(crit)}</div>
    </div>`;
  }).join("");

  const arcanaCards = (ARCANA_SKILLS[info.arcana] || []).map(s => {
    const src = SKILLS[info.arcana].find(x => x.icon === s.add);
    const borrowed = (src.mod + reforgeTotal(src.icon, info)) * (src.charge || 1) *
      (wep.skill?.[src.icon] || 1) * (1 + comboPct / 100);
    const hits = s.furyHit && fury ? [s.hits[0], ...s.hits] : s.hits;

    const calc = critMult => hits.map(([base, share]) => {
      const modifiers=bonusFor(critMult!==1);
        const ownBonus=1+(modifiers.arcana+furyBonus+awakeningLevel()*.1)/100;
        const borrowedBonus=1+(modifiers.talent+furyBonus)/100;
        const hit=damage*((base*ownBonus+share*borrowed*borrowedBonus)/100)*critMult*(1-COMBAT.enemyProt);
return Math.max(1, Math.floor(applyAdditional(
  Math.max(0, hit - COMBAT.enemyDef) * COMBAT.setEffect) * weapon * vip));
    });
    const show = list => `${list.reduce((a, b) => a + b, 0).toLocaleString()}<br>
      <small>${list.map(n => n.toLocaleString()).join(" + ")}</small>`;

    return `<div class="skill-card">
      <img src="icons/${s.icon}.png" alt="">
      <div><b>${s.name}</b><br>
      Normal: ${show(calc(1))}<br>
      Crit: ${show(calc(crit))}</div>
    </div>`;
  }).join("");

  const furyPick = `<label class="fury-control"><img src="icons/berserkers-fury.png" alt="" width="24">
    Berserker's Fury
    <select id="fury-level">
      ${["Off", "Level 1", "Level 2"].map((t, i) =>
        `<option value="${i}" ${i === fury ? "selected" : ""}>${t}</option>`).join("")}
    </select></label>`;

  document.getElementById("skills-view").innerHTML = `<div class="skill-cols">
    <div class="skill-column"><h3>${info.arcana || "Skills"} ${info.arcana === "Fury Fighter" ? furyPick : ""}</h3>
      ${cards || "Pick an arcana with skills added (press C)."}</div>
    ${arcanaCards ? `<div class="skill-column"><h3>Arcana Skills</h3>${arcanaCards}</div>` : ""}
  </div>`;
}
document.querySelectorAll(".set-btn")
  .forEach(b => b.addEventListener("click", renderSkills));

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn")
      .forEach(b => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".view")
      .forEach(v => v.hidden = v.id !== btn.dataset.view);
    renderSkills();
  });
});

document.addEventListener("change", e => { if (e.target.id !== "fury-level") renderSkills(); });
renderSkills();

document.getElementById("skills-view").addEventListener("input", e => {
  if (e.target.id === "fury-level") { localStorage.setItem("fury_level", e.target.value); renderSkills(); }
});

// Effect tiles: tap to toggle, hold to edit their optional modifiers.
const buffsBox = document.getElementById('buffs-box');
let modifierTab=localStorage.getItem('mabi_modifier_tab')||'additional';
const editable = {deathMark:'reforge',supportShot:'glyph',rageImpact:'glyph',pet:'variant',phantasm:'level'};
const pctLabel = id => {
 const b=BUFFS.find(x=>x.id===id);
 return b ? `${b.name}: ${effectPct(b).toFixed(2).replace(/\.00$/,'')}%${id==='exploit'?' and +1 Piercing':''}` : '';
};
function drawDebuffs() {
 const collapsed=localStorage.getItem('mabi_debuffs_collapsed')==='1';
 buffsBox.classList.toggle('debuffs-collapsed',collapsed);
 buffsBox.innerHTML='';
 const h=document.createElement('h3');
 const btn=document.createElement('button'); btn.type='button';btn.className='deb-toggle';
 btn.setAttribute('aria-expanded',String(!collapsed));
 btn.textContent=`${collapsed?'▸':'▾'} Damage Modifiers`;
 h.append(btn);
 const help=document.createElement('small');help.textContent=' Click to toggle · hold to configure';h.append(help);
 buffsBox.append(h);
 const tabs=document.createElement('div');tabs.className='modifier-tabs';
 [['additional','Additional Damage'],['bonus','Bonus Damage']].forEach(([key,title])=>{
  const b=document.createElement('button');b.type='button';b.className='modifier-tab';b.dataset.tab=key;
  b.textContent=title;b.setAttribute('aria-pressed',String(modifierTab===key));tabs.append(b);
 });
 buffsBox.append(tabs);
 const summary=document.createElement('div');summary.className='modifier-summary';
 const info=JSON.parse(localStorage.getItem('char_info')||'{}');
 summary.textContent=modifierTab==='additional'
  ? `Total Additional Damage: +${((additionalMultiplier()-1)*100).toFixed(2)}%`
  : `Talent: +${bonusTotals(info).talent.toFixed(2)}% | Arcana: +${bonusTotals(info).arcana.toFixed(2)}%`;
 buffsBox.append(summary);
 if(modifierTab==='bonus') {
  BONUS_SOURCES.forEach(b=>{
   const tile=document.createElement('button');tile.type='button';tile.className='effect-tile';tile.dataset.bonus=b.id;
   tile.setAttribute('aria-pressed',String(bonusActive().includes(b.id)));
   tile.title=`${b.name}: +${bonusPct(b.id)}%${b.id==='keenEye'?' (critical only)':''}`;
   const img=document.createElement('img');img.src=`icons/${b.id}.png`;img.alt='';
   const fallback=document.createElement('span');fallback.className='effect-fallback';fallback.hidden=true;
   fallback.textContent=b.name.slice(0,2).toUpperCase();img.onerror=()=>{img.hidden=true;fallback.hidden=false};
   const label=document.createElement('span');label.textContent=b.name;tile.append(img,fallback,label);buffsBox.append(tile);
  });return;
 }
 BUFFS.filter(b=>available(b.id)).forEach(b=>{
  const tile=document.createElement('button');tile.type='button';tile.className='effect-tile';tile.dataset.effect=b.id;
  tile.setAttribute('aria-pressed',String(enabled(b.id)));
  tile.title=pctLabel(b.id);
  const img=document.createElement('img');img.src=`icons/${b.id}.png`;img.alt='';
  const fallback=document.createElement('span');fallback.className='effect-fallback';fallback.hidden=true;fallback.textContent=b.name.slice(0,2).toUpperCase();
  img.onerror=()=>{img.hidden=true;fallback.hidden=false};
  const label=document.createElement('span');label.textContent=b.name;
  tile.append(img,fallback,label);buffsBox.append(tile);
 });
}
function openEffectMenu(id) {
 document.querySelector('.effect-menu')?.remove();
 if(!editable[id]||!available(id))return;
 const menu=document.createElement('div');menu.className='effect-menu';menu.setAttribute('role','dialog');
 menu.setAttribute('aria-label',`Configure ${id}`);
 const heading=document.createElement('h3');heading.textContent=BUFFS.find(b=>b.id===id).name;menu.append(heading);
 const addSelect=(title,key,opts)=>{
  const label=document.createElement('label');label.textContent=title;
  const select=document.createElement('select');select.dataset.key=key;
  select.style.cssText='display:block;width:100%;padding:8px;background:#101e2d;color:white;margin-top:5px';
  opts.forEach(([value,text])=>{const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o)});
  select.value=String(effectSettings[id]?.[key]??opts[0][0]);label.append(select);menu.append(label);
 };
 if(['deathMark','supportShot','rageImpact'].includes(id)) {
  const key=id==='deathMark'?'reforge':'glyph';
  const max=key==='reforge'?20:10;
  addSelect(key==='reforge'?'Reforge: '+BUFFS.find(b=>b.id===id).name:'Glyph: '+BUFFS.find(b=>b.id===id).name,
    key,Array.from({length:max+1},(_,i)=>[i,`Level ${i}`]));
  addSelect('Set effect','set',[[0,'Off'],[1,'On']]);
 } else if(id==='pet')addSelect('Pet bonus','variant',[['foxy','Foxyquin / Whale (+10%)'],['bunbun','Bunbun x4 (+15%)']]);
 else if(id==='phantasm')addSelect('Phantasmal Sight level','level',Array.from({length:6},(_,i)=>[i,`Level ${i}`]));
 const preview=document.createElement('p');preview.title='Calculated automatically';menu.append(preview);
 const current=()=>{const temp={...(effectSettings[id]||{})};menu.querySelectorAll('select').forEach(el=>temp[el.dataset.key]=el.value);return temp};
 const refresh=()=>{const old=effectSettings[id];effectSettings[id]=current();preview.textContent=pctLabel(id);effectSettings[id]=old};
 menu.addEventListener('change',refresh);
 const save=document.createElement('button');save.textContent='Save';save.type='button';
 save.onclick=()=>{effectSettings[id]=current();localStorage.setItem(effectConfigKey,JSON.stringify(effectSettings));menu.remove();drawDebuffs();renderSkills()};
 const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.type='button';cancel.onclick=()=>menu.remove();
 menu.append(save,cancel);document.body.append(menu);refresh();
}
function openBonusMenu(id) {
 if(id!=='bonusConjunction')return;
 document.querySelector('.effect-menu')?.remove();
 const menu=document.createElement('div');menu.className='effect-menu';
 const h=document.createElement('h3');h.textContent='Conjunction Bonus Damage';menu.append(h);
 const label=document.createElement('label');label.textContent='Bonus Damage (%)';
 const input=document.createElement('input');input.type='number';input.min='0';input.step='0.1';input.value=bonusPct(id);label.append(input);menu.append(label);
 const save=document.createElement('button');save.textContent='Save';save.onclick=()=>{bonusSettings.conjunction=Math.max(0,Number(input.value)||0);localStorage.setItem('mabi_bonus_settings',JSON.stringify(bonusSettings));menu.remove();drawDebuffs();renderSkills()};
 const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.onclick=()=>menu.remove();menu.append(save,cancel);document.body.append(menu);
}
const debStyle=document.createElement('style');
debStyle.textContent=`#buffs-box.debuffs-collapsed>.effect-tile,#buffs-box.debuffs-collapsed>.modifier-tabs,#buffs-box.debuffs-collapsed>.modifier-summary{display:none!important}
#buffs-box .deb-toggle{background:transparent;border:0;color:#89b4fa;font:inherit;font-weight:bold;cursor:pointer;padding:0}
#buffs-box.debuffs-collapsed{padding-bottom:10px}
#buffs-box .modifier-tabs,#buffs-box .modifier-summary{grid-column:1/-1;display:flex;gap:10px;align-items:center}
#buffs-box .modifier-tab[aria-pressed=true]{background:#316c56;color:white}`;
document.head.append(debStyle);
let holdTimer=null,held=false;
buffsBox.addEventListener('pointerdown',e=>{const tile=e.target.closest('.effect-tile');if(!tile||e.button!==0)return;
 held=false;clearTimeout(holdTimer);if(editable[tile.dataset.effect]||tile.dataset.bonus==='bonusConjunction')holdTimer=setTimeout(()=>{held=true;tile.dataset.bonus?openBonusMenu(tile.dataset.bonus):openEffectMenu(tile.dataset.effect)},550);
});
['pointerup','pointercancel','pointerleave'].forEach(t=>buffsBox.addEventListener(t,()=>clearTimeout(holdTimer)));
buffsBox.addEventListener('click',e=>{
 if(e.target.closest('.modifier-tab')){modifierTab=e.target.closest('.modifier-tab').dataset.tab;localStorage.setItem('mabi_modifier_tab',modifierTab);drawDebuffs();return}
 if(e.target.closest('.deb-toggle')){localStorage.setItem('mabi_debuffs_collapsed',localStorage.getItem('mabi_debuffs_collapsed')==='1'?'0':'1');drawDebuffs();return}
 const tile=e.target.closest('.effect-tile');if(!tile)return;
 if(held){held=false;return}
 if(tile.dataset.bonus){const id=tile.dataset.bonus;const on=bonusActive().filter(x=>x!==id);if(!bonusActive().includes(id))on.push(id);localStorage.setItem('mabi_bonus_active',JSON.stringify(on));drawDebuffs();renderSkills();return}
 const id=tile.dataset.effect;const on=activeBuffs().filter(x=>x!==id);
 if(!enabled(id))on.push(id);localStorage.setItem('buffs',JSON.stringify(on));drawDebuffs();renderSkills();
});
buffsBox.addEventListener('contextmenu',e=>{const tile=e.target.closest('.effect-tile');if(!tile)return;
 e.preventDefault();clearTimeout(holdTimer);held=false;tile.dataset.bonus?openBonusMenu(tile.dataset.bonus):openEffectMenu(tile.dataset.effect);
});
document.addEventListener('change',e=>{if(e.target.dataset.key==='arcana'){drawDebuffs();renderSkills()}});
drawDebuffs();
