import type { YearWrappedData } from "@/lib/reports/year-wrapped-data";

export interface WrappedSlideProps {
  data: YearWrappedData;
  active: boolean;
  onNext: () => void;
  isDesktop: boolean;
  reduced: boolean;
}

export function fmtR(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}R`;
}

export function fmtSignedR(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}R`;
}
