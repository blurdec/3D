/** Buttons for test mode, ?debug=1. */
export function setupDebug(actions: Record<string, () => void>): HTMLElement {
  const box = document.createElement('div');
  box.className = 'debug';
  box.innerHTML = '<b>โหมดทดสอบ 1 รอบ = 5 วินาที</b>';
  for (const [label, run] of Object.entries(actions)) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = run;
    box.append(b);
  }
  document.body.append(box);
  return box;
}
