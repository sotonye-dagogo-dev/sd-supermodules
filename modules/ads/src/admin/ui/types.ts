export interface AdminAccessProps {
  readonly allowed: boolean;
  readonly deniedMessage?: string;
}

export const DEFAULT_DENIED_MESSAGE = "You do not have access to the ads admin.";
