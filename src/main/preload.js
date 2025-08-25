const { contextBridge, ipcRenderer } = require('electron');

// 렌더러 프로세스에서 사용할 API 노출
contextBridge.exposeInMainWorld('electronAPI', {
  // 뉴스 검색
  searchNews: (params) => ipcRenderer.invoke('search-news', params),
  
  // 엑셀 내보내기 (나중에 구현)
  exportToExcel: (data) => ipcRenderer.invoke('export-excel', data),
  
  // 파일 다이얼로그 (나중에 구현)
  showSaveDialog: () => ipcRenderer.invoke('show-save-dialog'),
  
  // 대학 목록 로드
  loadUniversities: () => ipcRenderer.invoke('load-universities')
});