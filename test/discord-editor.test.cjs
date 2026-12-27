const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.value = "";
    this.listeners = {};
  }
  append(...children) {
    for (const child of children) {
      child.remove();
      child.parent = this;
      this.children.push(child);
      if (this.tag === "select" && !this.value) this.value = child.value;
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this);
    this.parent = undefined;
  }
  replaceChildren() {
    for (const child of [...this.children]) child.remove();
  }
  setAttribute() {}
  addEventListener(name, callback) { this.listeners[name] = callback; }
  click() { if (!this.disabled) this.listeners.click?.(); }
  focus() {}
}

function setup(payload) {
  const context = vm.createContext({
    document: { createElement: tag => new Element(tag) },
    Option: function (label, value) { const option = new Element("option"); option.value = value; return option; },
  });
  const factory = vm.runInContext(fs.readFileSync(path.join(__dirname, "../res/discord-editor.js"), "utf8") + "\ncreateDiscordEditor;", context);
  const host = new Element("div");
  const render = (grid, definitions) => definitions.map(definition => {
    const control = new Element("input");
    control.value = definition.value;
    control.name = definition.key;
    grid.append(control);
    return { definition, control };
  });
  const editor = factory(host, render, () => {});
  editor.load(payload);
  return { editor, host };
}
function all(node) { return [node, ...node.children.flatMap(all)]; }
function plain(value) { return JSON.parse(JSON.stringify(value)); }
function toolbar(fieldset) { return fieldset.children.find(child => child.className === "component-tools"); }

test("visual forms preserve all supported nested components and their options", () => {
  const payload = { component: {
    type: 17, accent_color: 0xd8bfd8, spoiler: true, components: [
      { type: 10, content: "Title" },
      { type: 1, components: [
        { type: 2, style: 5, label: "Visit", url: "https://example.com", emoji: { name: "⭐" }, disabled: false },
        { type: 25, groups: [{ label: "Links", components: [
          { type: 26, style: 3, label: "Read", url: "https://example.com/read", description: "Read more" },
        ] }] },
      ] },
      { type: 9, components: [{ type: 10, content: "Section" }], accessory: { type: 11, media: { url: "https://example.com/a.png" }, description: "Picture", spoiler: true } },
      { type: 12, items: [{ media: { url: "https://example.com/b.png" }, description: "Another picture", spoiler: false }] },
      { type: 14, spacing: 2, divider: false },
      { type: 24, items: [{ label: "Details", expanded: true, components: [{ type: 10, content: "Hidden text" }] }] },
    ],
  } };
  const { editor, host } = setup(payload);
  assert.deepEqual(plain(editor.read()), payload);
  const control = all(host).find(node => node.name === "content" && node.value === "Section");
  control.value = "Edited section";
  assert.equal(editor.read().component.components[2].components[0].content, "Edited section");
});

test("add, move, duplicate, and remove operate on component order", () => {
  const { editor, host } = setup({ component: { type: 17, components: [{ type: 10, content: "First" }, { type: 10, content: "Second" }] } });
  const list = host.children.find(child => child.className === "component-list");
  const tools = list.children[1].children.at(-1);
  tools.children[0].click();
  assert.equal(editor.read().component.components[0].content, "Second");
  tools.children[2].click();
  assert.equal(editor.read().component.components.length, 3);
  tools.children[3].click();
  assert.deepEqual(plain(editor.read().component.components).map(node => node.content), ["First", "Second"]);
  const addBar = toolbar(host);
  addBar.children[0].value = "14";
  addBar.children[1].click();
  assert.equal(editor.read().component.components.at(-1).type, 14);
});

test("button row controls cap additions and duplication at five actions", () => {
  const { editor, host } = setup({ component: { type: 17, components: [{ type: 1, components: [] }] } });
  const row = host.children.find(child => child.className === "component-list").children[0];
  const bar = toolbar(row);
  for (let i = 0; i < 6; i++) bar.children[1].click();
  assert.equal(editor.read().component.components[0].components.length, 5);
  assert.equal(bar.children[1].disabled, true);
});
