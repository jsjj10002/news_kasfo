const React = require('react');
const { useState, useEffect } = React;
require('./App.css');

function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUniversity, setSelectedUniversity] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchResults, setSearchResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [universities, setUniversities] = useState([]);

  useEffect(() => {
    // 대학 목록 로드
    loadUniversities();
  }, []);

  const loadUniversities = async () => {
    try {
      const response = await fetch('./data/universities.json');
      const data = await response.json();
      setUniversities(data.universities);
    } catch (error) {
      console.error('대학 목록 로드 실패:', error);
      // 기본 목록 사용
      setUniversities([
        { id: 'kangwon', fullName: '강원대학교', shortName: '강원대' },
        { id: 'kyungpook', fullName: '경북대학교', shortName: '경북대' },
        // ... 나머지는 실제 파일에서 로드
      ]);
    }
  };

  const categories = ['성과', '정책', '협약', '통합', '기타'];

  const handleSearch = async () => {
    setIsLoading(true);
    
    try {
      console.log('검색 시작:', { searchQuery, selectedUniversity, selectedCategory });
      
      // Electron IPC를 통한 실제 뉴스 검색
      const results = await window.electronAPI.searchNews({
        searchQuery,
        universityId: selectedUniversity,
        category: selectedCategory
      });

      console.log('검색 결과:', results);

      // 필터링 적용
      let filteredResults = results;
      
      if (selectedCategory !== 'all') {
        filteredResults = filteredResults.filter(result => 
          result.category === selectedCategory
        );
      }

      setSearchResults(filteredResults);
      setIsLoading(false);

    } catch (error) {
      console.error('검색 실패:', error);
      setSearchResults([]);
      setIsLoading(false);
      alert('검색 중 오류가 발생했습니다. 다시 시도해주세요.');
    }
  };

  const handleExport = async () => {
    try {
      // TODO: 엑셀 내보내기 구현
      // XLSX 라이브러리 사용
      alert('엑셀 파일로 내보내기 기능 구현 예정');
    } catch (error) {
      console.error('내보내기 실패:', error);
      alert('내보내기에 실패했습니다.');
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>37개 국립대 뉴스 통합 검색</h1>
        <p>국립대학 뉴스를 검색하고 AI로 요약하여 엑셀로 내보내세요</p>
      </header>

      <main className="search-container">
        <div className="search-form">
          <div className="form-row">
            <div className="form-group">
              <label>검색어</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="예: 협약, 통합, 성과, 정책 또는 대학명"
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <div className="form-group">
              <label>대학 선택</label>
              <select
                value={selectedUniversity}
                onChange={(e) => setSelectedUniversity(e.target.value)}
              >
                <option value="all">전체 (국립대 정책 포함)</option>
                {universities.map(uni => (
                  <option key={uni.id} value={uni.id}>{uni.fullName}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>카테고리</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="all">전체</option>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <button 
              onClick={handleSearch} 
              disabled={isLoading}
              className="search-button"
            >
              {isLoading ? '검색 중...' : '검색'}
            </button>
          </div>
        </div>

        <div className="results-section">
          <div className="results-header">
            <h2>검색 결과 ({searchResults.length}건)</h2>
            {searchResults.length > 0 && (
              <button onClick={handleExport} className="export-button">
                📊 엑셀로 내보내기
              </button>
            )}
          </div>

          {isLoading && (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>뉴스를 검색하고 AI로 요약하는 중...</p>
            </div>
          )}

          <div className="results-list">
            {searchResults.map(result => (
              <div key={result.id} className="result-item">
                <div className="result-header">
                  <h3>{result.title}</h3>
                  <span className={`category-tag ${result.category}`}>
                    {result.category}
                  </span>
                </div>
                <div className="result-meta">
                  <span className="university">🏛️ {result.university}</span>
                  <span className="date">📅 {result.date}</span>
                </div>
                <p className="summary">
                  <strong>AI 요약:</strong> {result.summary}
                </p>
                <div className="result-actions">
                  <a href={result.url} target="_blank" rel="noopener noreferrer">
                    🔗 원문 보기
                  </a>
                </div>
              </div>
            ))}
          </div>

          {searchResults.length === 0 && !isLoading && (
            <div className="empty-state">
              <h3>검색 결과가 없습니다</h3>
              <p>검색어를 입력하고 검색 버튼을 클릭해주세요.</p>
              <ul>
                <li>37개 국립대학 개별 검색 가능</li>
                <li>국립대 전체 정책 뉴스 검색 가능</li>
                <li>협약, 통합, 성과, 정책 등 키워드 검색</li>
                <li>AI가 자동으로 내용을 요약해드립니다</li>
              </ul>
            </div>
          )}
        </div>
      </main>

      <footer className="App-footer">
        <p>37개 국립대학 뉴스 통합 검색 시스템 | AI 요약 | 엑셀 내보내기</p>
      </footer>
    </div>
  );
}

module.exports = App;