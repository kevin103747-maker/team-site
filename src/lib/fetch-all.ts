// Supabase는 한 번에 1,000행까지만 돌려주고, 넘으면 오류 없이 잘라 버립니다.
// 이 도우미는 1,000행씩 끝까지 나눠 읽습니다.
// 주의: 반드시 order(...)를 넣어야 페이지 사이에 행이 빠지거나 겹치지 않습니다.

const PAGE = 1000;

export async function fetchAll<T>(
  build: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) {
      // 일부만 보여주면 잘린 줄 모르고 지나가므로, 오류로 멈춥니다.
      throw new Error(`목록을 불러오지 못했습니다: ${error.message}`);
    }
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  return all;
}
