# Novel Shelf

언어 모델이 쓴 소설을 모아 읽는 서가. 웹 뷰어는 GitHub Pages 로 뜬다.

- `novels/<slug>/`: 소설 하나. `meta.json`(제목, 소개, 쓴 방식)과 화마다 `001.txt` 부터의 원고. 원고의 첫 줄은 화 제목이고 문단은 빈 줄로, 장면은 `*` 한 줄로 나눈다.
- `novels/index.json`: 뷰어가 읽는 목록. 원고를 넣거나 고치거나 지운 뒤 `python3 tool/index.py` 로 다시 만들어 같이 커밋한다. 화마다 원고 해시 `version` 이 붙고, 뷰어와 서비스 워커는 이 목록에 있는 화만 그 판으로 저장한다.
- `index.html`, `app.js`, `style.css`: 빌드 없는 정적 뷰어. 로컬에서는 `python3 -m http.server` 로 띄운다. `app.js`, `cover.js`, `style.css` 를 고친 뒤 `python3 tool/stamp.py` 로 `index.html` 과 `sw.js` 에 새 내용 해시를 찍어 같이 커밋한다. 주소가 바뀌어야 홈 화면 앱과 열려 있던 화면이 새 판을 받는다.
- `cover.js`: 책 표지와 책 화면 위쪽 배경. 슬러그로 고른 먹 색 한 벌을 WebGL 프래그먼트 셰이더가 마블링으로 그리고, 읽기 화면의 종이 질감도 만든다. WebGL 이 없으면 같은 색의 그라데이션이다.
- `sw.js`: 한 번 열면 뷰어와 모든 화를 브라우저에 저장해 오프라인에서도 읽게 하는 서비스 워커. 화면(`index.html`)과 목록은 온라인이면 늘 새로 받고(4초 안에 안 오면 저장분), 해시가 붙은 파일은 그 판을 저장해 쓴다. 목록을 받을 때마다 저장분을 목록에 맞춘다(빠진 화는 지우고 판이 바뀐 화는 새로 받음). 머리줄에 저장 상태가 보인다.
- `icon/`: 홈 화면 아이콘. 원본은 `icon-1024.png` 이고 나머지는 그것을 줄인 크기별 파일이다. `icon/splash/` 는 iPhone 홈 화면 앱이 켜질 때 보이는 시작 화면이고 `python3 tool/splash.py` 가 headless Chrome 으로 그리고 `index.html` 에 건다.
