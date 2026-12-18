// farol.start: a board's new session in the configured workspace with the
// chosen agent profile; and the boards' language.
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../shared/settings";
import { boardLanguage, type CreateInput, DEVICE_LABEL, type StartPorts, startSession } from "../server/start";

function ports(patch: Partial<StartPorts> = {}, settings: Partial<typeof DEFAULT_SETTINGS> = {}) {
  const created: Array<{ workspaceId: string; input: CreateInput }> = [];
  const p: StartPorts = {
    settings: () => ({ ...DEFAULT_SETTINGS, profileId: "fast", ...settings }),
    workspace: async (name) => (name === "misc-chats" ? "misc-ws" : null),
    profile: async (id) => (id === "fast" ? { id, provider: "claude", modeId: "bypass" } : null),
    defaultModel: async (provider) => (provider === "claude" ? "opus-5.5" : null),
    create: async (workspaceId, input) => {
      created.push({ workspaceId, input });
      return { id: "agent-9" };
    },
    log: { warn: () => {} },
    ...patch,
  };
  return { p, created };
}

const start = { device: "farol-3a1f", text: "Make the login error friendlier" };

describe("starting a session from a board", () => {
  it("creates the agent in the workspace with the profile, the text as its first prompt", async () => {
    const { p, created } = ports();
    expect(await startSession(p, start)).toEqual({ ok: true, agent: "agent-9" });
    expect(created).toEqual([
      {
        workspaceId: "misc-ws",
        input: {
          config: { provider: "claude/opus-5.5", modeId: "bypass" },
          prompt: start.text,
          labels: { [DEVICE_LABEL]: "farol-3a1f" },
        },
      },
    ]);
  });

  it("uses the configured workspace name", async () => {
    const { p, created } = ports(
      { workspace: async (name) => (name === "other-project" ? "other-ws" : null) },
      { workspaceName: "other-project" },
    );
    expect(await startSession(p, start)).toEqual({ ok: true, agent: "agent-9" });
    expect(created[0]?.workspaceId).toBe("other-ws");
  });

  it("refuses without the configured workspace or profile, and on read-only boards", async () => {
    expect(await startSession(ports({ workspace: async () => null }).p, start)).toMatchObject({
      reason: "no_workspace",
    });
    expect(await startSession(ports({}, { profileId: "gone" }).p, start)).toMatchObject({ reason: "no_workspace" });
    expect(await startSession(ports({}, { allowActions: false }).p, start)).toMatchObject({ reason: "read_only" });
  });

  it("reports Paseo's refusal instead of throwing", async () => {
    const { p } = ports({
      create: async () => {
        throw new Error("workspace has no directory");
      },
    });
    expect(await startSession(p, start)).toEqual({
      ok: false,
      reason: "failed",
      message: "workspace has no directory",
    });
  });
});

describe("the boards' language", () => {
  it("follows the Paseo app unless set, and stays unknown until the app reports", () => {
    expect(boardLanguage("auto", null)).toBeUndefined();
    expect(boardLanguage("auto", "zh-CN")).toBe("zh");
    expect(boardLanguage("auto", "en")).toBe("en");
    expect(boardLanguage("zh", "en")).toBe("zh");
  });
});
