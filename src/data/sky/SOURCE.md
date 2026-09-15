# 하늘 데이터 출처

`scripts/fetch-sky-data.mjs`가 생성한다. 직접 고치지 말 것.

- 조회일: 2026-09-15
- [d3-celestial](https://github.com/ofrohn/d3-celestial) — Copyright (c) 2015, Olaf Frohn, BSD-3-Clause
  - `stars.json`: 6등급까지의 별. 원본 XHIP: An Extended Hipparcos Compilation
    (Anderson E., Francis C. 2012, VizieR V/137D)
  - `constellations.json`: IAU 88개 별자리 이름(한국어 포함)·라벨 위치·별자리 선
- 한국어 별자리 이름 5개(케페우스·백조·헤르쿨레스·봉황새·나침판자리)는 한국천문학회 표기로 바꿨다
- 좌표: J2000 적경·적위(도)
