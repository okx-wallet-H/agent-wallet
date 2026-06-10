export interface CliResult {
  ok: boolean;
  data: unknown;
  error?: string;
  pendingConfirmation?: boolean;
}
