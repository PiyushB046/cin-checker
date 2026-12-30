import test from 'node:test';
import assert from 'node:assert/strict';
import { checkList } from '../src/list.js';
import { row } from '../src/view.js';

// The few browser features view.js uses, so rows can be tested without a browser.
class FakeNode {
  constructor(tag) { Object.assign(this, { tag, attributes: {}, childNodes: [], listeners: {}, hidden: false }); }
  setAttribute(name, value) { this.attributes[name] = value; if (name === 'hidden') this.hidden = true; }
  addEventListener(name, run) { this.listeners[name] = run; }
  append(...nodes) { this.childNodes.push(...nodes); }
  get textContent() { return this.childNodes.map((n) => n.textContent ?? n).join(''); }
  set textContent(text) { this.childNodes = [text]; }
  find(tag) {
    for (const n of this.childNodes) {
      const found = n.tag === tag ? n : n.find?.(tag);
      if (found) return found;
    }
    return null;
  }
}
globalThis.document = { createElement: (tag) => new FakeNode(tag) };

const draw = (text, onFix) => row(checkList(text, 2026).entries[0], { onFix });

test('a very long number is cut short on the page, even in Details', () => {
  const node = draw(`L17110MH1973PLC${'1'.repeat(20000)}`);
  node.find('button').listeners.click();
  assert.match(node.textContent, /has 20000 digits, needs 6/);
  assert.ok(node.textContent.length < 1000, `${node.textContent.length} characters shown`);
  assert.ok(node.find('button').attributes['aria-label'].length < 100);
});

test('the Details button says what it will do, on screen and to screen readers', () => {
  const button = draw('AAA-1234').find('button');
  assert.deepEqual([button.textContent, button.attributes['aria-label']], ['Details', 'Details for AAA-1234']);
  button.listeners.click();
  assert.deepEqual([button.textContent, button.attributes['aria-label']], ['Close', 'Close details for AAA-1234']);
  button.listeners.click();
  assert.deepEqual([button.textContent, button.attributes['aria-label']], ['Details', 'Details for AAA-1234']);
});

test('only the wrong characters are marked', () => {
  assert.equal(draw('L17110XX1973PLC019786').find('mark').textContent, 'XX');
  assert.equal(draw('L1711OMH1973PLC019786').find('mark').textContent, 'O');
  assert.equal(draw('L17110MH1973PLC019786').find('mark'), null);
});

test('“Use this” passes on the entry to fix', () => {
  let fixed;
  const node = draw('AAA-123O', (entry) => { fixed = entry.suggestion; });
  node.find('button').listeners.click();
  assert.equal(fixed, 'AAA-1230');
});
