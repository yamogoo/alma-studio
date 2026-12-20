export interface NamingConfig {
  prefix: string;
  suffix?: string;
  strategy?: "numeric" | "semantic";
  semanticBase?: number;
}

export interface TokenNameConfig extends NamingConfig {
  index: number;
  label?: string;
}
