"use strict";

const byId = (id) => document.getElementById(id);

function create(tag, properties = {}) {
  return Object.assign(document.createElement(tag), properties);
}

const editor = byId("metaForm");
const output = byId("generatedMetaTags");
const copy = byId("copyButton");
const copyStatus = byId("copy-status");
const shareImage = byId("share-image");
const imageStatus = byId("image-status");
const previewMode = byId("preview-mode");
const syncToggle = byId("sync-fields");
let fieldNumber = 0;
let previewImageURL = "";
let previewTimer;

function renderFields(container, definitions) {
  return definitions.map((definition) => {
    const { key, label, multiline, lines, type, wide, value, options, suggestions, placeholder, hint, numeric } = definition;
    const id = "field-" + ++fieldNumber;
    const wrapper = create("div", { className: "field" + (wide || lines ? " wide" : "") });
    const control = create(options ? "select" : multiline || lines ? "textarea" : "input", { id, name: key });
    if (control instanceof HTMLInputElement) control.type = type === "url" ? "url" : "text";
    if (control instanceof HTMLTextAreaElement) control.rows = 2;
    if (placeholder) control.placeholder = placeholder;
    if (numeric) control.inputMode = "numeric";
    if (options) {
      for (const option of options) {
        const [optionValue, optionLabel] = Array.isArray(option) ? option : [option, option || "Omit"];
        control.append(new Option(optionLabel, optionValue));
      }
    }
    if (value !== undefined) control.value = value;

    wrapper.append(create("label", { htmlFor: id, textContent: label }));
    if (type === "color") {
      const colorField = create("div", { className: "color-field" });
      const picker = create("input", { type: "color", value: "#bc3248" });
      picker.setAttribute("aria-label", label + " picker");
      function setPickedColor() { control.value = picker.value; }
      picker.addEventListener("input", setPickedColor);
      picker.addEventListener("change", setPickedColor);
      control.addEventListener("input", () => {
        if (/^#[0-9a-f]{6}$/i.test(control.value.trim())) picker.value = control.value.trim();
      });
      colorField.append(control, picker);
      wrapper.append(colorField);
    } else {
      wrapper.append(control);
    }
    if (suggestions) {
      const list = create("datalist", { id: id + "-suggestions" });
      for (const suggestion of suggestions) list.append(new Option(suggestion, suggestion));
      control.setAttribute("list", list.id);
      wrapper.append(list);
    }
    if (hint) {
      const note = create("small", { id: id + "-hint", textContent: hint });
      control.setAttribute("aria-describedby", note.id);
      wrapper.append(note);
    }
    container.append(wrapper);
    return { control, wrapper, definition, initialValue: control.value.trim() };
  });
}

function fieldValues(fields) {
  return Object.fromEntries(fields.map(({ definition, control }) => [definition.key, control.value.trim()]));
}

function groupValues(groups) {
  return Object.fromEntries(groups.map((group) => [group.definition.id, group.rows.map(({ fields }) => fieldValues(fields))]));
}

function renderGroups(container, definitions, onRemove) {
  return definitions.map((definition) => {
    const details = create("details", { open: Boolean(definition.open) });
    details.append(create("summary", { textContent: definition.label }));
    container.append(details);
    if (!definition.repeat) {
      const grid = create("div", { className: "fields" });
      details.append(grid);
      return { definition, details, rows: [{ fields: renderFields(grid, definition.fields) }] };
    }

    const rows = [];
    const rowContainer = create("div", { className: "rows" });
    const add = create("button", { type: "button", className: "button secondary", textContent: "+ Add " + definition.repeat });
    details.append(rowContainer, add);
    function renumber() {
      rows.forEach(({ legend }, index) => { legend.textContent = definition.label + " " + (index + 1); });
    }
    function addRow(focus) {
      const row = create("fieldset");
      const legend = create("legend");
      const grid = create("div", { className: "fields" });
      const remove = create("button", { type: "button", className: "button secondary", textContent: "Remove " + definition.repeat });
      const entry = { legend, fields: renderFields(grid, definition.fields) };
      row.append(legend, grid, remove);
      rows.push(entry);
      rowContainer.append(row);
      renumber();
      remove.addEventListener("click", () => {
        const index = rows.indexOf(entry);
        rows.splice(index, 1);
        row.remove();
        renumber();
        (rows[index]?.fields[0].control || add).focus();
        onRemove?.(definition, index);
        update();
      });
      if (focus) entry.fields[0].control.focus();
      return entry;
    }
    add.addEventListener("click", () => addRow(true));
    if (definition.initial) addRow(false);
    function moveFirst(index) {
      const [entry] = rows.splice(index, 1);
      rows.unshift(entry);
      rowContainer.prepend(entry.legend.parentElement);
      renumber();
    }
    return { definition, details, rows, addRow, moveFirst };
  });
}

const page = renderFields(byId("page-fields"), Metadata.pageFields);
const pageGroups = renderGroups(byId("page-options"), Metadata.pageOptions);
const graph = renderFields(byId("graph-fields"), Metadata.graphFields);
const graphGroups = renderGroups(byId("graph-options"), Metadata.graphOptions, syncRemovedImage);
const cards = renderFields(byId("card-fields"), Metadata.cardFields);
const cardGroups = renderGroups(byId("card-options"), Metadata.cardOptions);
const moreGroups = renderGroups(byId("more-options"), Metadata.moreOptions);
const customRows = [];
const addCustom = byId("add-custom");
const graphImages = graphGroups.find(({ definition }) => definition.id === "image");
const lastEdited = new WeakMap();
let editNumber = 0;

function getControl(fields, key) {
  return fields.find(({ definition }) => definition.key === key)?.control;
}

const sharedText = [
  [getControl(page, "title"), getControl(graph, "og:title"), getControl(cards, "twitter:title")],
  [getControl(page, "description"), getControl(graph, "og:description"), getControl(cards, "twitter:description")],
  [getControl(page, "canonical"), getControl(graph, "og:url")],
];
const pageImage = getControl(page, "image");
const pageAlt = getControl(page, "image-alt");
const cardImage = getControl(cards, "twitter:image");
const cardAlt = getControl(cards, "twitter:image:alt");

function primaryImage() {
  const fields = graphImages.rows[0]?.fields || [];
  const url = getControl(fields, "og:image");
  const alias = getControl(fields, "og:image:url");
  return {
    url,
    alias,
    effective: url?.value.trim() || !alias?.value.trim() ? url : alias,
    alt: getControl(fields, "og:image:alt"),
  };
}

function newestValue(controls) {
  const populated = controls.filter((control) => control.value.trim());
  populated.sort((left, right) => (lastEdited.get(right) || 0) - (lastEdited.get(left) || 0));
  return populated[0]?.value || "";
}

function setValues(controls, value) {
  for (const control of controls) {
    if (control.value !== value) control.value = value;
  }
}

function syncImageFrom(source) {
  const first = primaryImage();
  if (source === first.url || source === first.alias) {
    setValues([pageImage, cardImage], first.effective.value);
  } else if (source === pageImage || source === cardImage) {
    const { effective, alias, url } = first.effective ? first : addPrimaryImage();
    setValues([pageImage, cardImage, effective], source.value);
    if (!source.value.trim()) setValues([url, alias], source.value);
  } else if (source === first.alt || source === pageAlt || source === cardAlt) {
    const { alt } = first.alt ? first : addPrimaryImage();
    setValues([pageAlt, cardAlt, alt], source.value);
  }
}

function addPrimaryImage() {
  graphImages.addRow(false);
  return primaryImage();
}

function selectPrimaryImage() {
  const index = graphImages.rows.findIndex(({ fields }) => ["og:image", "og:image:url"].some((key) =>
    getControl(fields, key).value.trim()));
  if (index > 0) graphImages.moveFirst(index);
  return primaryImage();
}

function syncRemovedImage(definition, index) {
  if (definition.id !== "image" || index !== 0 || !syncToggle.checked) return;
  const { effective, alt } = selectPrimaryImage();
  setValues([pageImage, cardImage], effective?.value || "");
  setValues([pageAlt, cardAlt], effective?.value.trim() ? alt.value : "");
}

syncToggle.addEventListener("change", () => {
  if (syncToggle.checked) {
    for (const peers of sharedText) setValues(peers, newestValue(peers));
    let { effective, alt } = selectPrimaryImage();
    const images = [pageImage, effective, cardImage].filter(Boolean);
    const descriptions = [pageAlt, alt, cardAlt].filter(Boolean);
    const imageValue = newestValue(images);
    const altValue = newestValue(descriptions);
    if (!effective && (imageValue || altValue)) ({ effective, alt } = addPrimaryImage());
    setValues([pageImage, effective, cardImage].filter(Boolean), imageValue);
    setValues([pageAlt, alt, cardAlt].filter(Boolean), altValue);
  }
  update();
});

addCustom.addEventListener("click", () => {
  const row = create("fieldset");
  const legend = create("legend", { textContent: "Custom meta tag" });
  const grid = create("div", { className: "fields" });
  const [{ control }] = renderFields(grid, [{
    key: "custom", label: "Attributes", multiline: true, wide: true,
    placeholder: "name=example\ncontent=Your value",
  }]);
  control.rows = 3;
  control.spellcheck = false;
  const error = create("p", { className: "inline-error", id: control.id + "-error", hidden: true });
  error.setAttribute("role", "status");
  control.setAttribute("aria-describedby", error.id);
  const remove = create("button", { type: "button", className: "button secondary", textContent: "Remove tag" });
  const entry = { control, error };
  row.append(legend, grid, error, remove);
  byId("custom-rows").append(row);
  customRows.push(entry);
  control.focus();
  remove.addEventListener("click", () => {
    const index = customRows.indexOf(entry);
    customRows.splice(index, 1);
    row.remove();
    (customRows[index]?.control || addCustom).focus();
    update();
  });
});

function updateVisibility(groups, type) {
  for (const { definition, details, rows } of groups) {
    details.hidden = !Metadata.applies(definition, type);
    for (const { fields } of rows) {
      for (const item of fields) item.wrapper.hidden = !Metadata.applies(item.definition, type);
    }
  }
}

function webURL(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function missingImage(message) {
  shareImage.hidden = true;
  imageStatus.hidden = false;
  imageStatus.textContent = message;
}

function updatePreview(preview) {
  const site = preview.site || webURL(preview.url)?.hostname;
  byId("share-site").textContent = site || "example.com";
  byId("share-title").textContent = preview.title || "Your page title";
  byId("share-description").textContent = preview.description || "Your description will appear here.";
  byId("share-card").classList.toggle("compact", Boolean(preview.compact));
  shareImage.alt = preview.alt || "";
  const imageURL = webURL(preview.image)?.href || "";
  if (imageURL === previewImageURL) {
    if (!imageURL) missingImage(preview.image ? "Use an HTTP or HTTPS image URL" : "No preview image");
    return;
  }

  previewImageURL = imageURL;
  clearTimeout(previewTimer);
  shareImage.removeAttribute("src");
  if (!imageURL) {
    missingImage(preview.image ? "Use an HTTP or HTTPS image URL" : "No preview image");
    return;
  }
  missingImage("Loading image…");
  previewTimer = setTimeout(() => { shareImage.src = imageURL; }, 350);
}

shareImage.addEventListener("load", () => {
  if (shareImage.src !== previewImageURL) return;
  shareImage.hidden = false;
  imageStatus.hidden = true;
});
shareImage.addEventListener("error", () => {
  if (shareImage.src === previewImageURL) missingImage("Image could not be loaded");
});

let result;
function showPreview() {
  updatePreview(previewMode.value === "cards" ? result.cardPreview : result.graphPreview);
}

function update() {
  const graphValues = fieldValues(graph);
  const cardValues = fieldValues(cards);
  updateVisibility(graphGroups, graphValues["og:type"]);
  updateVisibility(cardGroups, cardValues["twitter:card"]);
  result = Metadata.build({
    page: fieldValues(page),
    pageGroups: groupValues(pageGroups),
    graph: graphValues,
    graphGroups: groupValues(graphGroups),
    usePage: byId("use-page").checked,
    cards: cardValues,
    cardGroups: groupValues(cardGroups),
    moreGroups: groupValues(moreGroups),
    custom: customRows.map(({ control }) => control.value),
  });
  if (output.value !== result.output) {
    output.value = result.output;
    copyStatus.textContent = "";
  }
  copy.disabled = !result.output;
  const errorCount = result.errors.filter(Boolean).length;
  const countLabel = result.count + (result.count === 1 ? " tag" : " tags");
  byId("tag-count").textContent = errorCount ? countLabel + " · " + errorCount + " incomplete" : countLabel;
  customRows.forEach(({ control, error }, index) => {
    const message = result.errors[index] || "";
    error.hidden = !message;
    if (error.textContent !== message) error.textContent = message;
    control.setAttribute("aria-invalid", Boolean(message));
  });
  updateIndicators();
  showPreview();
}

const tabs = Array.from(editor.querySelectorAll('[role="tab"]'));
const usePage = byId("use-page");

function createIndicator(heading) {
  const label = heading.textContent.trim();
  const indicator = create("span", { className: "edit-indicator", hidden: true });
  const count = create("span", { className: "edit-count" });
  indicator.setAttribute("aria-hidden", "true");
  indicator.append(count);
  heading.append(indicator);
  let previous;
  let unseen = false;

  return (entries, visible) => {
    const signature = JSON.stringify(entries);
    const changed = signature !== previous;
    const nextUnseen = !visible && (unseen || (previous !== undefined && changed));
    if (!changed && unseen === nextUnseen) return;
    previous = signature;
    unseen = nextUnseen;

    const total = entries.length;
    const message = [label];
    if (total) message.push(total + (total === 1 ? " edited field" : " edited fields"));
    if (unseen) message.push("updated while hidden");
    const accessibleName = message.join(", ");
    if (heading.getAttribute("aria-label") !== accessibleName) heading.setAttribute("aria-label", accessibleName);
    count.hidden = !total;
    count.textContent = total ? String(total) : "";
    indicator.hidden = !total && !unseen;
    indicator.toggleAttribute("data-unseen", unseen);
  };
}

function editedFields(fields) {
  return fields.flatMap(({ control, initialValue, wrapper }) => {
    const value = control.value.trim();
    return !wrapper.hidden && value !== initialValue ? [[control.id, value]] : [];
  });
}

function watchSection(details, entries) {
  const show = createIndicator(details.firstElementChild);
  details.addEventListener("toggle", updateIndicators);
  return { details, entries, show };
}

function watchGroups(groups) {
  return groups.map(({ details, rows }) => watchSection(details, () => rows.flatMap(({ fields }) => editedFields(fields))));
}

const indicatorTabs = [
  { fields: page, groups: watchGroups(pageGroups) },
  {
    fields: graph,
    groups: watchGroups(graphGroups),
    settings: () => usePage.checked === usePage.defaultChecked ? [] : [[usePage.id, usePage.checked]],
  },
  { fields: cards, groups: watchGroups(cardGroups) },
  {
    fields: [],
    groups: [...watchGroups(moreGroups), watchSection(byId("custom-tags"), () => customRows.flatMap(({ control }) => {
      const value = control.value.trim();
      return value ? [[control.id, value]] : [];
    }))],
  },
].map((definition, index) => ({
  ...definition,
  panel: byId(tabs[index].getAttribute("aria-controls")),
  show: createIndicator(tabs[index]),
}));

function updateIndicators() {
  for (const { fields, groups, panel, show, settings } of indicatorTabs) {
    const visible = !panel.hidden;
    const entries = [...editedFields(fields), ...(settings?.() || [])];
    for (const group of groups) {
      if (group.details.hidden) continue;
      const groupEntries = group.entries();
      group.show(groupEntries, visible && group.details.open);
      entries.push(...groupEntries);
    }
    show(entries, visible);
  }
}

function selectTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.tabIndex = active ? 0 : -1;
    tab.setAttribute("aria-selected", active);
    byId(tab.getAttribute("aria-controls")).hidden = !active;
  }
  updateIndicators();
}

for (const tab of tabs) {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    const index = tabs.indexOf(tab);
    const position = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (position === undefined) return;
    event.preventDefault();
    selectTab(tabs[position]);
    tabs[position].focus();
  });
}

editor.addEventListener("submit", (event) => event.preventDefault());
editor.addEventListener("input", (event) => {
  const source = event.target;
  lastEdited.set(source, ++editNumber);
  if (syncToggle.checked && source !== syncToggle) {
    const peers = sharedText.find((fields) => fields.includes(source));
    if (peers) setValues(peers, source.value);
    else syncImageFrom(source);
  }
  update();
});
editor.addEventListener("change", (event) => {
  if (event.target !== syncToggle) update();
});
previewMode.addEventListener("change", showPreview);

copy.addEventListener("click", async () => {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
    await navigator.clipboard.writeText(output.value);
    copyStatus.textContent = "Copied to clipboard.";
  } catch {
    output.focus();
    output.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      // The selection stays available for manual copying.
    }
    if (copied) copy.focus();
    copyStatus.textContent = copied ? "Copied to clipboard." : "HTML selected. Use your device’s copy command.";
  }
});

update();
byId("workspace").hidden = false;
