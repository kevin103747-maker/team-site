// 서버 동작의 결과 형태와, DB 함수가 돌려준 오류 문구를 화면용으로 바꾸는 도우미
export type ActionState = { error?: string };

export function toActionError(message: string | undefined): string {
  // DB 함수가 직접 쓴 안내 문구는 "TS:"로 시작합니다. 그 외 오류는 내용을 숨깁니다.
  if (message?.startsWith("TS:")) {
    return message.slice(3).trim();
  }
  return "처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
}
