const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const NewsScraper = require('../scraper/newsScraper');

let mainWindow;
let newsScraper;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '../../assets/icon.png')
  });

  const isDev = process.env.NODE_ENV === 'development';
  
  if (isDev) {
    mainWindow.loadURL('http://localhost:9000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// 뉴스 스크래퍼 초기화
app.whenReady().then(() => {
  newsScraper = new NewsScraper();
});

// IPC 핸들러들
ipcMain.handle('search-news', async (event, { searchQuery, universityId, category }) => {
  try {
    console.log('뉴스 검색 시작:', { searchQuery, universityId, category });
    
    if (!newsScraper) {
      newsScraper = new NewsScraper();
    }

    // 웹 스크래핑으로 뉴스 수집
    const newsResults = await newsScraper.searchNews(searchQuery, universityId, 15);
    
    // TODO: 카테고리 자동 분류 및 AI 요약
    const processedResults = newsResults.map((news, index) => ({
      id: index + 1,
      title: news.title,
      university: detectUniversity(news.title, news.summary),
      category: detectCategory(news.title, news.summary),
      date: formatDate(news.date),
      summary: news.summary || '요약 정보 없음',
      url: news.url,
      source: news.source,
      platform: news.platform
    }));

    console.log(`검색 완료: ${processedResults.length}개 결과`);
    return processedResults;
    
  } catch (error) {
    console.error('뉴스 검색 실패:', error);
    return [];
  }
});

// 대학 감지 함수
function detectUniversity(title, summary) {
  const text = `${title} ${summary}`.toLowerCase();
  
  // 국립대 전체 키워드 체크
  const generalKeywords = ['국립대', '국공립대', '지방국립대', '거점국립대'];
  if (generalKeywords.some(keyword => text.includes(keyword))) {
    return '국립대 전체';
  }

  // 특정 대학 감지 (간단 버전)
  const universities = [
    { names: ['강원대', '강원대학교'], result: '강원대' },
    { names: ['경북대', '경북대학교'], result: '경북대' },
    { names: ['경상국립대', '경상대', 'gnu'], result: '경상국립대' },
    { names: ['부산대', '부산대학교', 'pnu'], result: '부산대' },
    { names: ['전남대', '전남대학교', 'cnu'], result: '전남대' },
    { names: ['전북대', '전북대학교'], result: '전북대' },
    { names: ['제주대', '제주대학교'], result: '제주대' },
    { names: ['충남대', '충남대학교'], result: '충남대' },
    { names: ['충북대', '충북대학교'], result: '충북대' }
  ];

  for (const uni of universities) {
    if (uni.names.some(name => text.includes(name))) {
      return uni.result;
    }
  }

  return '기타';
}

// 카테고리 감지 함수
function detectCategory(title, summary) {
  const text = `${title} ${summary}`.toLowerCase();
  
  const categories = {
    '성과': ['수상', '선정', '1위', '우수', '탁월', '성과', '성공', '달성', '획득'],
    '정책': ['정책', '방침', '계획', '추진', '발표', '시행', '도입', '개선'],
    '협약': ['협약', '협정', 'mou', '업무협약', '상호협력', '파트너십', '제휴'],
    '통합': ['통합', '합병', '통폐합', '개편', '재편', '구조조정']
  };

  for (const [category, keywords] of Object.entries(categories)) {
    if (keywords.some(keyword => text.includes(keyword))) {
      return category;
    }
  }

  return '기타';
}

// 날짜 포맷팅 함수
function formatDate(dateString) {
  if (!dateString) return new Date().toISOString().split('T')[0];
  
  try {
    // 다양한 날짜 형식 처리
    let date;
    if (dateString.includes('분 전') || dateString.includes('시간 전') || 
        dateString.includes('일 전') || dateString.includes('어제')) {
      date = new Date();
    } else {
      date = new Date(dateString);
    }
    
    if (isNaN(date.getTime())) {
      return new Date().toISOString().split('T')[0];
    }
    
    return date.toISOString().split('T')[0];
  } catch (error) {
    return new Date().toISOString().split('T')[0];
  }
}

// 앱 종료 시 브라우저 정리
app.on('before-quit', async () => {
  if (newsScraper) {
    await newsScraper.closeBrowser();
  }
});