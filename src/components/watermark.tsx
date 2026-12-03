// 화면 전체에 열람자 닉네임을 흐리게 깔아 둡니다. 유출을 막지는 못하고, 스크린샷이 누구 화면인지 남기는 용도입니다.
export function Watermark({ text }: { text: string }) {
  const safe = text.replace(/[<>&"']/g, "");
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='280' height='170'>` +
    `<text x='20' y='95' transform='rotate(-20 140 85)' font-family='sans-serif' font-size='16' fill='gray' fill-opacity='0.16'>${safe}</text>` +
    `</svg>`;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 select-none"
      style={{
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
      }}
    />
  );
}
