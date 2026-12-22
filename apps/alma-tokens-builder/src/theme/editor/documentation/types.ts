export interface ApiRow {
  name: string;
  type: string;
  description?: string;
  default?: string;
  required?: boolean;
  example?: string;
  deprecated?: boolean;
  choices?: string[];
}

export interface ApiSection {
  label?: string;
  column: string;
  rows: ApiRow[];
}

export interface ReferenceDocumentation {
  title: string;
  description: string;
  details?: string[];
  syntax?: string[];
  sections: ApiSection[];
}

export interface ComponentApiMetadata {
  structure: {
    parent?: import('../workbench/catalog/entries').CatalogId;
    overrides: number;
    composite: boolean;
  };
  styleTokens?: string[];
  props: ApiRow[];
  events: ApiRow[];
  slots: ApiRow[];
  exposed: ApiRow[];
}
export interface ComponentSource {
  path: string;
  label: string;
  kind: 'component' | 'styles' | 'related';
  language: string;
  load: () => Promise<string>;
}
