import { $, on, esc, copy } from '../core/dom.js';
import { TREES } from '../data/troubleshoot.js';

let activeTreeId = TREES[0].id;
let history = [];

function getTree() {
  return TREES.find(t => t.id === activeTreeId) || TREES[0];
}

export function selectTree(treeId) {
  const found = TREES.find(t => t.id === treeId);
  if (!found) return;
  activeTreeId = found.id;
  history = [];
  renderTrees();
}

export function renderTrees() {
  const picker = $('#treePicker');
  const stage = $('#treeStage');
  if (!picker || !stage) return;

  picker.innerHTML = TREES.map(
    t =>
      `<button type="button" class="chip${t.id === activeTreeId ? ' active' : ''}" data-tree="${t.id}" aria-pressed="${t.id === activeTreeId}">${esc(t.title)}</button>`
  ).join('');

  const tree = getTree();
  const currentKey = history.length ? history[history.length - 1].next : tree.start;
  const node = tree.nodes[currentKey];

  const trailHtml = history.length
    ? `<ol class="dt-trail">${history.map(h => `<li><span class="meta">${esc(h.q)}</span> &rarr; <strong>${esc(h.choice)}</strong></li>`).join('')}</ol>`
    : '';

  if (node.done) {
    const summaryText =
      `Diagnostic Record: ${tree.title}\n` +
      `Symptom: ${tree.symptom}\n` +
      history.map((h, i) => `${i + 1}. ${h.q} -> ${h.choice}`).join('\n') +
      `\nLikely Cause: ${node.cause}\n` +
      `Recommended Actions:\n` +
      node.steps.map(s => `- ${s}`).join('\n');

    stage.innerHTML = `
      <div class="card-head">
        <span class="badge ok">\u2714 Root Cause Isolated</span>
        <span class="tag">${esc(tree.category)}</span>
      </div>
      <h3>${esc(tree.title)}</h3>
      ${trailHtml}
      <div class="dt-result">
        <p><strong>Likely Root Cause:</strong> ${esc(node.cause)}</p>
        <p><strong>Corrective Actions:</strong></p>
        <ol class="steps">${node.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      </div>
      <div class="row">
        <button type="button" class="btn" id="dtCopy">Copy diagnostic trail</button>
        <button type="button" class="btn ghost" id="dtBack">Back one step</button>
        <button type="button" class="btn ghost" id="dtReset">Restart tree</button>
      </div>`;

    on($('#dtCopy'), 'click', () => copy(summaryText));
  } else {
    stage.innerHTML = `
      <div class="card-head">
        <span class="eyebrow">Guided Fault Isolation · Step ${history.length + 1}</span>
        <span class="tag">${esc(tree.category)}</span>
      </div>
      <h3>${esc(tree.title)}</h3>
      <p class="meta"><strong>Symptom:</strong> ${esc(tree.symptom)}</p>
      ${trailHtml}
      <div class="dt-question">
        <p>${esc(node.q)}</p>
        <div class="row">
          <button type="button" class="btn" data-ans="yes">${esc(node.yesLabel)}</button>
          <button type="button" class="btn ghost" data-ans="no">${esc(node.noLabel)}</button>
        </div>
      </div>
      ${history.length ? '<div class="row"><button type="button" class="btn ghost" id="dtBack">Back one step</button><button type="button" class="btn ghost" id="dtReset">Restart</button></div>' : ''}`;

    on($('[data-ans="yes"]', stage), 'click', () => {
      history.push({ q: node.q, choice: node.yesLabel, next: node.yes });
      renderTrees();
    });
    on($('[data-ans="no"]', stage), 'click', () => {
      history.push({ q: node.q, choice: node.noLabel, next: node.no });
      renderTrees();
    });
  }

  on($('#dtBack'), 'click', () => {
    history.pop();
    renderTrees();
  });
  on($('#dtReset'), 'click', () => {
    history = [];
    renderTrees();
  });
}

export function initTroubleshoot() {
  on($('#treePicker'), 'click', e => {
    const b = e.target.closest('button[data-tree]');
    if (b) selectTree(b.dataset.tree);
  });
  renderTrees();
}
