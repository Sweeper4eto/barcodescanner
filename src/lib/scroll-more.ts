export function canScrollMoreDown(input: {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  threshold?: number;
}): boolean {
  const threshold = input.threshold ?? 8;
  return input.scrollHeight - input.scrollTop - input.clientHeight > threshold;
}
