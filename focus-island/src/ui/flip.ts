import { icon } from './dom';

/** One line with a switch at its end. Returns how to show it on or off. */
export function flip(list: Element, id: string, name: string, about: string, turn: () => void): (on: boolean) => void {
  const li = document.createElement('li'), button = document.createElement('button');
  button.type = 'button'; button.className = 'switch'; button.setAttribute('role', 'switch');
  button.innerHTML = `<i class="dot">${icon(id)}</i><span>${name}<small>${about}</small></span><i class="flip"></i>`;
  button.onclick = turn; li.append(button); list.append(li);
  return (on) => { button.ariaChecked = String(on); };
}
