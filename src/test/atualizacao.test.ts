import { describe, expect, it } from "vitest";
import { isNewerVersion, versionNumber } from "@/lib/atualizacao";

describe("Atualização do app", () => {
  it("extrai o número de tags e versões 1.0.N", () => {
    expect(versionNumber("v1.0.12")).toBe(12);
    expect(versionNumber("1.0.3")).toBe(3);
    expect(versionNumber("1.0")).toBeNull();
    expect(versionNumber("outra")).toBeNull();
  });
  it("reconhece release mais nova que a versão instalada", () => {
    expect(isNewerVersion("v1.0.12", "1.0.11")).toBe(true);
    expect(isNewerVersion("v1.0.11", "1.0.11")).toBe(false);
    expect(isNewerVersion("v1.0.10", "1.0.11")).toBe(false);
  });
  it("trata versão instalada fora do padrão como antiga", () => {
    expect(isNewerVersion("v1.0.1", "1.0")).toBe(true);
    expect(isNewerVersion("sem-versao", "1.0")).toBe(false);
  });
});
