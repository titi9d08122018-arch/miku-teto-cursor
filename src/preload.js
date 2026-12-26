const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  onStateUpdate: (cb) => ipcRenderer.on('state-update', (_e, state) => cb(state)),
  onCursorMove: (cb) => ipcRenderer.on('cursor-move', (_e, pos) => cb(pos)),
  onMouseEvent: (cb) => ipcRenderer.on('mouse-event', (_e, ev) => cb(ev)),
  onTriggerAction: (cb) => ipcRenderer.on('trigger-action', (_e, clipId) => cb(clipId)),
  setState: (patch) => ipcRenderer.send('set-state', patch),
  triggerAction: (clipId) => ipcRenderer.send('trigger-action', clipId),
});
