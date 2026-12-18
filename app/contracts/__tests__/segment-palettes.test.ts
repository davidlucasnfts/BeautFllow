import { describe, it, expect } from "vitest";
import {
  themes,
  contrastRatio,
  readableTextOn,
  focusRingColor,
  inkOn,
} from "../segment-palettes";

// WCAG 2.2 AA: texto normal ≥ 4,5:1; contorno de foco/componente ≥ 3:1
describe("contraste dos temas (TC-VIS-02)", () => {
  it("contrastRatio confere com valores conhecidos", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 0);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });

  for (const [id, theme] of Object.entries(themes)) {
    const { primary, secondary, accent } = theme.palette;
    it(`${id}: texto sobre primária, secundária e destaque é legível (≥ 4,5)`, () => {
      expect(contrastRatio(readableTextOn(primary), primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(readableTextOn(secondary), secondary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(readableTextOn(accent), accent)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${id}: texto na cor do tema sobre fundo claro é legível (≥ 4,5)`, () => {
      expect(contrastRatio(inkOn(primary), "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(inkOn(primary), "#FAFAFA")).toBeGreaterThanOrEqual(4.5);
    });
    it(`${id}: anel de foco visível sobre fundo branco (≥ 3)`, () => {
      expect(contrastRatio(focusRingColor(primary), "#FFFFFF")).toBeGreaterThanOrEqual(3);
    });
  }
});
