import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('barisDesktop', {
  isDesktop: true,
  openBackupsFolder: () => ipcRenderer.invoke('desktop:open-backups'),
});
