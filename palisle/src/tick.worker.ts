/* Browsers slow down timers in hidden tabs, sometimes to once a minute. Timers in a worker keep going. */
let id = 0;
onmessage = (e: MessageEvent<boolean>) => {
  clearInterval(id);
  if (e.data) id = setInterval(() => postMessage(0), 250) as unknown as number;
};
export {};
