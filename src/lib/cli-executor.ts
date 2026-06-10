import { spawn, execSync } from "child_process";
import type { CliResult } from "@/types/tools";

const ONCHAINOS_BIN = process.env.ONCHAINOS_BIN || "/root/.local/bin/onchainos";

const CLI_TIMEOUT = 60_000;

export function isCliAvailable(): boolean {
  try {
    execSync(`"${ONCHAINOS_BIN}" --version`, { stdio: "pipe", timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

export function getCliPath(): string {
  return ONCHAINOS_BIN;
}

export async function executeCli<T = any>(
  args: string[],
  options?: { timeout?: number; extraEnv?: Record<string, string> }
): Promise<CliResult<T>> {
  return new Promise((resolve) => {
    const child = spawn(ONCHAINOS_BIN, args, {
      env: { ...process.env, ...options?.extraEnv },
      stdio: ["pipe", "pipe", "pipe"],
    });

    child.stdin?.end();

    let stdout = "";
    let stderr = "";

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    const timer = setTimeout(() => {
      child.kill();
      resolve({ ok: false, error: "命令执行超时，请重试" });
    }, options?.timeout || CLI_TIMEOUT);

    child.on("close", (code) => {
      clearTimeout(timer);

      let parsed: any;
      try {
        parsed = JSON.parse(stdout.trim() || "{}");
      } catch {
        resolve({
          ok: false,
          error: `CLI 解析错误: ${stderr || stdout || "无输出"}`,
        });
        return;
      }

      if (code === 2 || parsed.confirming) {
        resolve({
          ok: false,
          confirming: true,
          message: parsed.message || "需要用户确认",
          next: parsed.next || "",
          error: parsed.message || "需要用户确认",
          data: parsed.data,
          notifications: parsed.notifications,
        });
        return;
      }

      if (code === 3) {
        resolve({
          ok: false,
          error: parsed.message || "需要设置",
          errorCode: parsed.errorCode,
          data: parsed.data,
          notifications: parsed.notifications,
        });
        return;
      }

      if (code !== 0 || !parsed.ok) {
        resolve({
          ok: false,
          error: parsed.error || `CLI 错误 (exit ${code})`,
          notifications: parsed.notifications,
        });
        return;
      }

      resolve({
        ok: true,
        data: parsed.data as T,
        notifications: parsed.notifications,
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        ok: false,
        error: `无法启动 CLI: ${err.message}。请确保 onchainos 已安装。`,
      });
    });
  });
}
