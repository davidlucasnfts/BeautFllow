// Testes de regressão da auditoria de segurança (09/12/2026).
// Cobrem as travas que não dependem do banco.
import { describe, it, expect } from "vitest";
import {
  isAbusiveBatch,
  proceduresFromPath,
  sensitiveProceduresIn,
} from "../batch-guard";
import { isAllowedPushEndpoint } from "../push-endpoint";
import {
  passwordFingerprint,
  sessionMatchesPassword,
} from "../session-fingerprint";
import { clearFailures, isLockedOut, registerFailure } from "../rate-limit";
import { isSensitiveProcedure } from "@contracts/sensitive-procedures";

describe("trava de lote (tentativas em massa numa requisição)", () => {
  it("lê os procedimentos do caminho", () => {
    expect(proceduresFromPath("/api/trpc/salon.list,localAuth.me")).toEqual([
      "salon.list",
      "localAuth.me",
    ]);
  });

  it("recusa login repetido em lote", () => {
    const path =
      "/api/trpc/" + Array(50).fill("localAuth.login").join(",");
    expect(isAbusiveBatch(path)).toBe(true);
  });

  it("recusa rota sensível agrupada com outra rota", () => {
    expect(isAbusiveBatch("/api/trpc/localAuth.login,salon.list")).toBe(true);
    expect(isAbusiveBatch("/api/trpc/public.book,public.book")).toBe(true);
  });

  it("recusa lote mesmo com vírgula codificada", () => {
    expect(
      isAbusiveBatch("/api/trpc/localAuth.login%2ClocalAuth.login")
    ).toBe(true);
  });

  it("aceita rota sensível sozinha", () => {
    expect(isAbusiveBatch("/api/trpc/localAuth.login")).toBe(false);
    expect(isAbusiveBatch("/api/trpc/invite.acceptInvite")).toBe(false);
  });

  it("aceita lotes normais do app (sem rota sensível)", () => {
    expect(
      isAbusiveBatch("/api/trpc/localAuth.me,salon.list,dashboard.metrics")
    ).toBe(false);
  });

  it("identifica rotas sensíveis", () => {
    expect(sensitiveProceduresIn("/api/trpc/localAuth.me")).toEqual([]);
    expect(isSensitiveProcedure("localAuth.resetPassword")).toBe(true);
    expect(isSensitiveProcedure("localAuth.me")).toBe(false);
  });
});

describe("endereço de notificação push (SSRF)", () => {
  it("aceita serviços oficiais dos navegadores", () => {
    expect(
      isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")
    ).toBe(true);
    expect(
      isAllowedPushEndpoint(
        "https://updates.push.services.mozilla.com/wpush/v2/abc"
      )
    ).toBe(true);
    expect(
      isAllowedPushEndpoint("https://wns2-bl2p.notify.windows.com/w/?token=x")
    ).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
  });

  it("recusa endereços internos e não-HTTPS", () => {
    expect(
      isAllowedPushEndpoint("http://169.254.169.254/latest/meta-data")
    ).toBe(false);
    expect(isAllowedPushEndpoint("https://localhost/x")).toBe(false);
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/a")).toBe(
      false
    );
    expect(isAllowedPushEndpoint("nao-e-url")).toBe(false);
  });

  it("recusa domínios que só imitam o nome", () => {
    expect(
      isAllowedPushEndpoint("https://fcm.googleapis.com.atacante.com/x")
    ).toBe(false);
    expect(isAllowedPushEndpoint("https://evilfcm.googleapis.com/x")).toBe(
      false
    );
    expect(
      isAllowedPushEndpoint("https://user:pw@fcm.googleapis.com/fcm/send/a")
    ).toBe(false);
    expect(
      isAllowedPushEndpoint("https://fcm.googleapis.com:8443/fcm/send/a")
    ).toBe(false);
  });
});

describe("sessão derrubada ao trocar a senha", () => {
  const secret = "segredo-de-teste";

  it("sessão vale com a senha atual", () => {
    const fp = passwordFingerprint("hash-atual", secret);
    expect(sessionMatchesPassword(fp, "hash-atual", secret)).toBe(true);
  });

  it("sessão antiga deixa de valer depois da troca de senha", () => {
    const antiga = passwordFingerprint("hash-antigo", secret);
    expect(sessionMatchesPassword(antiga, "hash-novo", secret)).toBe(false);
  });

  it("sessão sem impressão (emitida antes da correção) não vale", () => {
    expect(sessionMatchesPassword(undefined, "hash-atual", secret)).toBe(false);
  });

  it("impressão não expõe o hash", () => {
    const fp = passwordFingerprint("hash-atual", secret);
    expect(fp).not.toContain("hash");
    expect(fp).toHaveLength(22);
  });
});

describe("bloqueio de login por conta", () => {
  it("bloqueia após o limite de falhas e libera ao limpar", () => {
    const key = "login-fail:teste@exemplo.com";
    clearFailures(key);
    for (let i = 0; i < 9; i++) registerFailure(key, 60_000);
    expect(isLockedOut(key, 10)).toBe(false);
    registerFailure(key, 60_000);
    expect(isLockedOut(key, 10)).toBe(true);
    clearFailures(key);
    expect(isLockedOut(key, 10)).toBe(false);
  });

  it("janela expirada não bloqueia", () => {
    const key = "login-fail:expira@exemplo.com";
    clearFailures(key);
    for (let i = 0; i < 10; i++) registerFailure(key, -1);
    expect(isLockedOut(key, 10)).toBe(false);
  });
});
