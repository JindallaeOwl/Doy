# 도살장

브라우저에서 실행되는 90년대풍 1인칭 고어 슈터입니다. Three.js로 만들었고 빌드 과정이 없습니다.

> 과격한 신체 훼손 묘사가 들어 있습니다.

## 실행

ES 모듈을 쓰므로 `index.html`을 직접 열지 말고 정적 서버로 띄웁니다.

```bash
python3 -m http.server 8000
```

그다음 http://localhost:8000 을 엽니다.

## 조작

| 키 | 동작 |
|---|---|
| WASD / 방향키 | 이동 |
| 마우스 | 시점 |
| 스페이스 / 좌클릭 | 발사 |
| 1 / 2 / 3 / 4 | 샷건 / 전기톱 / 네일건 / 더블배럴 |
| Q / 휠 | 무기 순환 |
| R | 장전, 사망 후 재시작 |
| Shift | 달리기 |
| ` | 개발자 메뉴(구역 이동, 무적, 적 소환 등) |

## 구역

도살장 → 납골당. 적을 모두 죽이면 바닥이 열리고 핏줄기가 그쪽으로 이어집니다. 뛰어내리면 다음 구역으로 갑니다. 마지막 구역 다음에는 적이 늘어난 채 처음 구역으로 돌아갑니다.

## 구조

- `js/main.js` 플레이어, 무기, HUD, 루프
- `js/enemy.js` 적 AI, 모션, 부위 파괴 / `js/demons.js` 적 5종의 조형
- `js/physics.js` 입자 물리 / `js/gore.js` 장기, 피, 핏자국 / `js/nails.js` 못과 벽 꽂기
- `js/levels.js` 구역 데이터(지형, 조명, 적과 보급품 배치) / `js/props.js` 촛대, 뼈 무더기, 매달린 고기 / `js/ossuary.js` 납골 벽에 박힌 입체 뼈
- `js/world.js` 지형 생성과 충돌 / `js/shaders.js`, `js/textures.js`, `js/palette.js` 화면 질감
- `assets/weapon/` 손과 무기 이미지(340×210 PNG). 같은 이름과 크기로 바꾸면 교체됩니다
- `js/dev.js` 개발자 메뉴
- `tools/` 개발용. `node tools/bake.js`는 무기 이미지를 다시 굽고, `node tools/play.js <포트> <출력 폴더> <장면>`은 장면 테스트를 실행합니다(Playwright 필요)
- `vendor/` Three.js (MIT)
