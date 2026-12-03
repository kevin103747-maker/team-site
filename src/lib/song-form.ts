// 곡 입력 폼에서 쓰는 상태 형태와 입력값 읽기 도우미
export type SongFormState = {
  error?: string;
  values?: Record<string, string[]>;
  nonce?: number;
};

// 오류가 났을 때 입력했던 값을 되돌려 보여주기 위해 모아 둡니다.
export function collectValues(formData: FormData): Record<string, string[]> {
  const values: Record<string, string[]> = {};
  for (const key of new Set(Array.from(formData.keys()))) {
    if (key.startsWith("$")) continue;
    values[key] = formData.getAll(key).map(String);
  }
  return values;
}

export function numberList(formData: FormData, key: string): number[] {
  return formData
    .getAll(key)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
}

export function parseReferences(formData: FormData) {
  const refs: { title: string; url: string; note: string }[] = [];
  for (let i = 0; i < 5; i++) {
    refs.push({
      title: String(formData.get(`ref_title_${i}`) ?? ""),
      url: String(formData.get(`ref_url_${i}`) ?? ""),
      note: String(formData.get(`ref_note_${i}`) ?? ""),
    });
  }
  return refs;
}
