'use strict';
/* 언어: 기본은 영어, 첫 화면과 멈춤 메뉴에서 한국어로 바꾼다(바꾸면 새로 불러온다).
   코드 속 글은 KE('한국어', 'English')로 나란히 적는다. index.html 은 영어로 적고, 아래 PAGE 가 한국어로 바꾼다 */
const LANG = (() => { try { return localStorage.getItem('jeongsok.lang') === 'ko' ? 'ko' : 'en'; } catch (e) { return 'en'; } })(), KE = LANG === 'ko' ? k => k : (k, e) => e;
const waveN = n => KE(n + '구간', 'Wave ' + n); // 3구간 / Wave 3
document.documentElement.lang = LANG;
const Lang = {
  set(v) { try { localStorage.setItem('jeongsok.lang', v); } catch (e) { /* 저장 못 하면 이번만 */ } location.reload(); }, flip() { Lang.set(LANG === 'ko' ? 'en' : 'ko'); },
  page(P) { // 영어로 적힌 페이지 글을 한국어로
    if (LANG !== 'ko') return; document.title = P[document.title] || document.title; const w = document.createTreeWalker(document.body, 5); let n; const tr = s => { const t = s.trim(); return P[t] !== undefined ? s.replace(t, P[t]) : null; };
    while ((n = w.nextNode())) { if (n.nodeType === 3) { if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) { const v = tr(n.nodeValue); if (v !== null) n.nodeValue = v; } } else { const a = n.getAttribute('aria-label'), v = a && tr(a); if (v) n.setAttribute('aria-label', v); } }
  }
};
