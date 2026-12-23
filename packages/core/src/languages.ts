export interface LanguageSpec {
  id: number;
  name: string;
  color: string;
  mineral: string;
}

export const LANGUAGES: readonly LanguageSpec[] = [
  { id: 0, name: 'TypeScript', color: '#d97736', mineral: 'Terracotta' },
  { id: 1, name: 'JavaScript', color: '#c9a23f', mineral: 'Ochre' },
  { id: 2, name: 'Rust', color: '#b55233', mineral: 'Iron Oxide' },
  { id: 3, name: 'Python', color: '#4b7a9b', mineral: 'Slate Blue' },
  { id: 4, name: 'Go', color: '#4e9a8f', mineral: 'Malachite' },
  { id: 5, name: 'CSS', color: '#7a8f63', mineral: 'Sage' },
  { id: 6, name: 'Markup', color: '#c46d5e', mineral: 'Sandstone' },
  { id: 7, name: 'Data', color: '#8c8273', mineral: 'Limestone' },
  { id: 8, name: 'Docs', color: '#b8afa0', mineral: 'Chalk' },
  { id: 9, name: 'Shell', color: '#5c6773', mineral: 'Basalt' },
  { id: 10, name: 'Systems', color: '#6e7d91', mineral: 'Granite' },
  { id: 11, name: 'Other', color: '#666b70', mineral: 'Shale' },
] as const;

const EXT_TO_LANG_ID: Record<string, number> = {
  ts: 0,
  tsx: 0,
  mts: 0,
  cts: 0,
  js: 1,
  jsx: 1,
  mjs: 1,
  cjs: 1,
  rs: 2,
  py: 3,
  pyi: 3,
  go: 4,
  css: 5,
  scss: 5,
  sass: 5,
  less: 5,
  html: 6,
  htm: 6,
  vue: 6,
  svelte: 6,
  astro: 6,
  svg: 6,
  json: 7,
  jsonc: 7,
  yaml: 7,
  yml: 7,
  toml: 7,
  xml: 7,
  sql: 7,
  md: 8,
  mdx: 8,
  txt: 8,
  rst: 8,
  sh: 9,
  bash: 9,
  zsh: 9,
  fish: 9,
  ps1: 9,
  c: 10,
  h: 10,
  cpp: 10,
  cc: 10,
  cxx: 10,
  hpp: 10,
  cs: 10,
  java: 10,
  kt: 10,
  swift: 10,
  zig: 10,
};

export function detectLanguage(filePath: string): LanguageSpec {
  const normalized = filePath.toLowerCase();
  const base = normalized.split('/').pop() ?? normalized;

  if (base === 'dockerfile' || base === 'makefile' || base.endsWith('.dockerfile')) {
    return LANGUAGES[9];
  }
  if (base === 'license' || base === 'readme') {
    return LANGUAGES[8];
  }
  if (base === '.gitignore' || base === '.env.example' || base === '.editorconfig') {
    return LANGUAGES[7];
  }

  const dotIdx = base.lastIndexOf('.');
  if (dotIdx > 0) {
    const ext = base.slice(dotIdx + 1);
    const id = EXT_TO_LANG_ID[ext];
    if (id !== undefined) {
      return LANGUAGES[id];
    }
  }
  return LANGUAGES[11];
}
