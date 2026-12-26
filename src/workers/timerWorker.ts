/// <reference lib="webworker" />

type IncomingMessage = { type: 'start'; endAt: number } | { type: 'stop' };
type OutgoingMessage = { type: 'tick'; now: number } | { type: 'done'; now: number };

let intervalId: ReturnType<typeof setInterval> | null = null;
let targetEndAt: number | null = null;

function clearTimer(): void {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
  targetEndAt = null;
}

function check(): void {
  if (targetEndAt === null) return;
  const now = Date.now();
  if (now >= targetEndAt) {
    clearTimer();
    const msg: OutgoingMessage = { type: 'done', now };
    self.postMessage(msg);
  } else {
    const msg: OutgoingMessage = { type: 'tick', now };
    self.postMessage(msg);
  }
}

self.onmessage = (event: MessageEvent<IncomingMessage>) => {
  const data = event.data;
  if (data.type === 'start') {
    clearTimer();
    targetEndAt = data.endAt;
    check();
    intervalId = setInterval(check, 250);
  } else if (data.type === 'stop') {
    clearTimer();
  }
};
