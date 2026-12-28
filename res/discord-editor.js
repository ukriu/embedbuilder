"use strict";

function createDiscordEditor(host, renderFields, changed) {
  const names = { 1: "Button row", 2: "Link button", 9: "Section", 10: "Text", 11: "Thumbnail", 12: "Media gallery", 14: "Separator", 17: "Container", 24: "Collapsible", 25: "Overflow menu", 26: "Menu link" };
  const field = (key, label, extra = {}) => ({ key, label, ...extra });
  const boolean = (key, label) => field(key, label, { options: [["", "Default"], ["true", "Yes"], ["false", "No"]] });
  const media = [field("url", "Media URL", { type: "url" }), field("description", "Alt text"), boolean("spoiler", "Spoiler")];
  const emoji = [field("emoji-name", "Emoji name or Unicode", { hint: "For <:bwaa:123456>, enter bwaa here and 123456 as the custom emoji ID." }), field("emoji-id", "Custom emoji ID", { numeric: true, placeholder: "123456789012345678" }), boolean("emoji-animated", "Animated emoji")];
  const action = [field("label", "Label"), field("url", "URL", { type: "url" }), ...emoji, boolean("disabled", "Disabled")];
  const common = [field("id", "Component ID (optional)", { numeric: true })];
  const schemas = {
    2: action,
    10: [field("content", "Markdown text", { multiline: true, wide: true })],
    11: [...media, field("size", "Thumbnail size", {
      options: [["", "Default"], ["0", "Large responsive"], ["1", "Large"], ["2", "Medium responsive"], ["3", "Medium"], ["4", "Small"]],
      hint: "Thumbnails are square. Use a Media Gallery for a wide image.",
    })],
    14: [boolean("divider", "Show dividing line"), field("spacing", "Spacing", { options: [["", "Default"], ["1", "Small"], ["2", "Large"]] })],
    17: [field("accent_color", "Accent color", { type: "color", placeholder: "#d8bfd8" }), boolean("spoiler", "Spoiler")],
    26: [...action, field("description", "Description")],
    item: media,
    collapseItem: [field("label", "Label"), field("description", "Description"), boolean("expanded", "Expanded initially")],
    menuGroup: [field("label", "Group label (optional)")],
  };
  let root;

  function button(text, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "button secondary";
    element.textContent = text;
    element.addEventListener("click", action);
    return element;
  }

  function fields(container, type, value) {
    const grid = document.createElement("div");
    grid.className = "fields";
    container.append(grid);
    const definitions = [...(typeof type === "number" ? common : []), ...(schemas[type] || [])];
    const initial = {
      ...value,
      url: value.media?.url || value.url,
      "emoji-name": value.emoji?.name,
      "emoji-id": value.emoji?.id,
      "emoji-animated": value.emoji?.animated,
    };
    if (type === 17 && Number.isInteger(value.accent_color)) initial.accent_color = "#" + value.accent_color.toString(16).padStart(6, "0");
    const controls = renderFields(grid, definitions.map(definition => ({
      ...definition, value: initial[definition.key] == null ? "" : String(initial[definition.key]),
    })));
    return () => {
      const result = {};
      let icon;
      for (const { definition, control } of controls) {
        const key = definition.key;
        const text = control.value.trim();
        if (!text) continue;
        if (key.startsWith("emoji-")) {
          icon ||= {};
          icon[key.slice(6)] = key === "emoji-animated" ? text === "true" : text;
        } else if (["spoiler", "expanded", "disabled", "divider"].includes(key)) result[key] = text === "true";
        else if (["id", "spacing", "size"].includes(key)) result[key] = Number(text);
        else if (key === "accent_color") result[key] = /^#[\da-f]{6}$/i.test(text) ? parseInt(text.slice(1), 16) : text;
        else if ((type === 11 || type === "item") && key === "url") result.media = { url: text };
        else result[key] = text;
      }
      if (icon) result.emoji = icon;
      if (type === 2 || type === 26) result.style = type === 2 ? 5 : 3;
      if (typeof type === "number") result.type = type;
      return result;
    };
  }

  function list(parent, allowed, values, maximum, label) {
    const rows = [];
    const area = document.createElement("div");
    area.className = "component-list";
    const toolbar = document.createElement("div");
    toolbar.className = "component-tools";
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Component to add");
    for (const type of allowed) select.append(new Option(names[type] || label, String(type)));
    const add = button("+ Add " + label, () => append(allowed.find(type => String(type) === select.value), {}, true));
    toolbar.append(select, add);
    parent.append(area, toolbar);
    function refresh() {
      add.disabled = rows.length >= maximum;
      rows.forEach((row, i) => {
        row.up.disabled = i === 0;
        row.down.disabled = i === rows.length - 1;
        row.duplicate.disabled = rows.length >= maximum;
        area.append(row.element);
      });
    }
    function append(type, value, focus) {
      if (rows.length >= maximum) return;
      const element = document.createElement("fieldset");
      element.className = "component-node";
      const legend = document.createElement("legend");
      legend.textContent = names[type] || label;
      element.append(legend);
      const read = node(element, type, value);
      const tools = document.createElement("div");
      tools.className = "component-tools";
      const entry = { element, read };
      function move(offset) {
        const index = rows.indexOf(entry);
        rows.splice(index, 1);
        rows.splice(index + offset, 0, entry);
        refresh();
        changed();
      }
      entry.up = button("↑", () => move(-1));
      entry.up.setAttribute("aria-label", "Move " + legend.textContent + " up");
      entry.down = button("↓", () => move(1));
      entry.down.setAttribute("aria-label", "Move " + legend.textContent + " down");
      entry.duplicate = button("Duplicate", () => append(type, read(), true));
      const remove = button("Remove", () => {
        rows.splice(rows.indexOf(entry), 1);
        element.remove();
        refresh();
        add.focus();
        changed();
      });
      tools.append(entry.up, entry.down, entry.duplicate, remove);
      element.append(tools);
      rows.push(entry);
      refresh();
      if (focus) {
        legend.tabIndex = -1;
        legend.focus();
        changed();
      }
    }
    for (const value of values || []) append(value.type || allowed[0], value, false);
    return () => rows.map(row => row.read());
  }

  function node(container, type, value) {
    const readFields = fields(container, type, value);
    let readChildren;
    let childrenKey;
    let readAccessory;
    if ([1, 9, 17, "collapseItem", "menuGroup"].includes(type)) {
      const allowed = { 1: [2, 25], 9: [10], 17: [10, 1, 9, 12, 14, 24], collapseItem: [10, 1, 9, 12, 14], menuGroup: [26] }[type];
      readChildren = list(container, allowed, value.components, { 1: 5, 9: 3, menuGroup: 8 }[type] || 39, "component");
      childrenKey = "components";
    }
    if (type === 12 || type === 24 || type === 25) {
      const itemType = { 12: "item", 24: "collapseItem", 25: "menuGroup" }[type];
      childrenKey = type === 25 ? "groups" : "items";
      readChildren = list(container, [itemType], value[childrenKey], type === 25 ? 8 : 10, { 12: "media item", 24: "collapsible item", 25: "menu group" }[type]);
    }
    if (type === 9) {
      const label = document.createElement("label");
      label.textContent = "Section accessory";
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Section accessory type");
      for (const kind of [11, 2, 25]) select.append(new Option(names[kind], String(kind)));
      select.value = String(value.accessory?.type || 11);
      const area = document.createElement("fieldset");
      const versions = new Map();
      let kind = Number(select.value);
      function mount(initial) {
        area.replaceChildren();
        readAccessory = node(area, kind, initial);
      }
      mount(value.accessory || {});
      select.addEventListener("change", () => {
        versions.set(kind, readAccessory());
        kind = Number(select.value);
        mount(versions.get(kind) || {});
        changed();
      });
      label.append(select);
      container.append(label, area);
    }
    return () => {
      const result = readFields();
      if (readChildren) result[childrenKey] = readChildren();
      if (readAccessory) result.accessory = readAccessory();
      return result;
    };
  }

  function load(payload) {
    host.replaceChildren();
    root = node(host, 17, payload.component);
  }
  load({ component: { type: 17, components: [] } });
  return { load, read: () => ({ component: root() }) };
}
