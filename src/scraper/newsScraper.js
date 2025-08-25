const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');

class NewsScraper {
  constructor() {
    this.browser = null;
    this.universities = null;
    this.loadUniversities();
  }

  async loadUniversities() {
    try {
      const filePath = path.join(__dirname, '../../data/universities.json');
      const data = await fs.readFile(filePath, 'utf8');
      this.universities = JSON.parse(data);
    } catch (error) {
      console.error('대학 목록 로드 실패:', error);
    }
  }

  async initBrowser() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
    }
  }

  async closeBrowser() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  // 네이버 뉴스 검색
  async searchNaverNews(keyword, maxResults = 50) {
    await this.initBrowser();
    const page = await this.browser.newPage();
    
    try {
      // User-Agent 설정
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      const searchUrl = `https://search.naver.com/search.naver?where=news&query=${encodeURIComponent(keyword)}&sort=1&start=1`;
      await page.goto(searchUrl, { waitUntil: 'networkidle0' });

      // 뉴스 결과 추출
      const newsResults = await page.evaluate(() => {
        const articles = document.querySelectorAll('.news_area');
        return Array.from(articles).map(article => {
          const titleElement = article.querySelector('.news_tit');
          const summaryElement = article.querySelector('.dsc_txt_wrap');
          const sourceElement = article.querySelector('.info_group .press');
          const dateElement = article.querySelector('.info_group .info:last-child');
          
          return {
            title: titleElement?.textContent?.trim() || '',
            url: titleElement?.href || '',
            summary: summaryElement?.textContent?.trim() || '',
            source: sourceElement?.textContent?.trim() || '',
            date: dateElement?.textContent?.trim() || '',
            platform: 'naver'
          };
        }).filter(item => item.title && item.url);
      });

      return newsResults.slice(0, maxResults);
    } catch (error) {
      console.error('네이버 뉴스 검색 실패:', error);
      return [];
    } finally {
      await page.close();
    }
  }

  // 다음 뉴스 검색
  async searchDaumNews(keyword, maxResults = 50) {
    await this.initBrowser();
    const page = await this.browser.newPage();
    
    try {
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      const searchUrl = `https://search.daum.net/search?w=news&q=${encodeURIComponent(keyword)}&sort=recency`;
      await page.goto(searchUrl, { waitUntil: 'networkidle0' });

      const newsResults = await page.evaluate(() => {
        const articles = document.querySelectorAll('.news_item');
        return Array.from(articles).map(article => {
          const titleElement = article.querySelector('.tit_main .link_txt');
          const summaryElement = article.querySelector('.desc');
          const sourceElement = article.querySelector('.info_news .txt_info');
          const dateElement = article.querySelector('.info_news .txt_date');
          
          return {
            title: titleElement?.textContent?.trim() || '',
            url: titleElement?.href || '',
            summary: summaryElement?.textContent?.trim() || '',
            source: sourceElement?.textContent?.trim() || '',
            date: dateElement?.textContent?.trim() || '',
            platform: 'daum'
          };
        }).filter(item => item.title && item.url);
      });

      return newsResults.slice(0, maxResults);
    } catch (error) {
      console.error('다음 뉴스 검색 실패:', error);
      return [];
    } finally {
      await page.close();
    }
  }

  // 구글 뉴스 검색 (백업)
  async searchGoogleNews(keyword, maxResults = 30) {
    await this.initBrowser();
    const page = await this.browser.newPage();
    
    try {
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      const searchUrl = `https://news.google.com/search?q=${encodeURIComponent(keyword)}&hl=ko&gl=KR&ceid=KR:ko`;
      await page.goto(searchUrl, { waitUntil: 'networkidle0' });

      const newsResults = await page.evaluate(() => {
        const articles = document.querySelectorAll('article');
        return Array.from(articles).map(article => {
          const titleElement = article.querySelector('h3 a');
          const sourceElement = article.querySelector('[data-testid="source-name"]');
          const dateElement = article.querySelector('time');
          
          return {
            title: titleElement?.textContent?.trim() || '',
            url: titleElement?.href ? `https://news.google.com${titleElement.href}` : '',
            summary: '',
            source: sourceElement?.textContent?.trim() || '',
            date: dateElement?.getAttribute('datetime') || dateElement?.textContent?.trim() || '',
            platform: 'google'
          };
        }).filter(item => item.title && item.url);
      });

      return newsResults.slice(0, maxResults);
    } catch (error) {
      console.error('구글 뉴스 검색 실패:', error);
      return [];
    } finally {
      await page.close();
    }
  }

  // 대학별 검색어 생성
  generateSearchQueries(searchTerm, universityId = null) {
    const queries = [];
    
    if (universityId && universityId !== 'all') {
      // 특정 대학 검색
      const university = this.universities?.universities?.find(u => u.id === universityId);
      if (university) {
        university.aliases.forEach(alias => {
          queries.push(`${alias} ${searchTerm}`.trim());
        });
      }
    } else {
      // 전체 검색
      if (searchTerm) {
        // 일반 키워드 검색
        queries.push(searchTerm);
        
        // 국립대 관련 키워드와 조합
        this.universities?.generalKeywords?.forEach(keyword => {
          queries.push(`${keyword} ${searchTerm}`.trim());
        });
      } else {
        // 검색어가 없는 경우 국립대 일반 키워드만
        queries.push(...(this.universities?.generalKeywords || []));
      }
    }
    
    return [...new Set(queries)]; // 중복 제거
  }

  // 통합 뉴스 검색
  async searchNews(searchTerm, universityId = 'all', maxResultsPerQuery = 20) {
    const queries = this.generateSearchQueries(searchTerm, universityId);
    const allResults = [];
    
    console.log(`검색 쿼리: ${queries.join(', ')}`);
    
    for (const query of queries.slice(0, 5)) { // 최대 5개 쿼리
      try {
        // 각 플랫폼에서 검색
        const [naverResults, daumResults] = await Promise.all([
          this.searchNaverNews(query, maxResultsPerQuery),
          this.searchDaumNews(query, maxResultsPerQuery)
        ]);
        
        allResults.push(...naverResults, ...daumResults);
        
        // 요청 간 지연
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        console.error(`쿼리 "${query}" 검색 실패:`, error);
      }
    }

    // 중복 제거 (URL 기준)
    const uniqueResults = [];
    const seenUrls = new Set();
    
    for (const result of allResults) {
      if (!seenUrls.has(result.url) && result.title && result.url) {
        seenUrls.add(result.url);
        uniqueResults.push({
          ...result,
          searchQuery: searchTerm,
          universityFilter: universityId,
          scrapedAt: new Date().toISOString()
        });
      }
    }

    console.log(`총 ${uniqueResults.length}개 뉴스 발견`);
    return uniqueResults;
  }

  // 특정 뉴스 상세 내용 추출
  async getNewsContent(url) {
    await this.initBrowser();
    const page = await this.browser.newPage();
    
    try {
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });

      const content = await page.evaluate(() => {
        // 다양한 뉴스 사이트의 본문 선택자 시도
        const selectors = [
          '.news_view .article_txt', // 네이버 뉴스
          '#harmonyContainer', // 네이버 뉴스 (다른 버전)
          '.article_body', // 다음 뉴스
          '.news_view', // 일반적인 뉴스 사이트
          'article', // HTML5 article 태그
          '.content', // 일반적인 컨텐츠
          '.article-content',
          '.post-content'
        ];

        let articleText = '';
        
        for (const selector of selectors) {
          const element = document.querySelector(selector);
          if (element) {
            // 광고, 관련기사 등 불필요한 내용 제거
            const clonedElement = element.cloneNode(true);
            const unwantedSelectors = ['.ad', '.advertisement', '.related', '.recommend', 
                                     '.social-share', '.tag', '.category', '.author'];
            
            unwantedSelectors.forEach(sel => {
              clonedElement.querySelectorAll(sel).forEach(el => el.remove());
            });
            
            articleText = clonedElement.textContent || clonedElement.innerText || '';
            if (articleText.length > 100) break; // 충분한 내용이 있으면 중단
          }
        }

        return {
          content: articleText.trim(),
          title: document.querySelector('h1')?.textContent?.trim() || 
                 document.querySelector('.news_title')?.textContent?.trim() || 
                 document.querySelector('title')?.textContent?.trim() || ''
        };
      });

      return content;
    } catch (error) {
      console.error('뉴스 내용 추출 실패:', error);
      return { content: '', title: '' };
    } finally {
      await page.close();
    }
  }
}

module.exports = NewsScraper;