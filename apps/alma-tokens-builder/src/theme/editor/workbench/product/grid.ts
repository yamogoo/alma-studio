import type { BrandSection, Cell } from './brand';

export const sectionWidth = 448;
export const hasComponents = (section: BrandSection) =>
  section.groups.some(group => group.items.some(item => item.definitionId));
export const automaticWidth = (section: BrandSection) => hasComponents(section) ? 624 : sectionWidth;
export const frameWidth = (section: BrandSection) => section.width ?? automaticWidth(section);
// Leave room for the section heading, action and padding.
export const minSectionSize = { width: 200, height: 96 };
export function validSectionSize(size: Pick<BrandSection, 'width' | 'height'>) {
  return (['width', 'height'] as const).every(key => {
    const value = size[key];
    return value === undefined || (Number.isSafeInteger(value) && value >= minSectionSize[key]);
  });
}
const gap = 40;
export const pitch = sectionWidth + gap;
const emptyHeight = 192;
const sameCell = (a: Cell, b: Cell) => a.column === b.column && a.row === b.row;

export function nextCell(sections: Cell[], preferred?: Cell): Cell {
  const cell = preferred ? { ...preferred } : { column: 0, row: 0 };
  while (sections.some(section => sameCell(section, cell))) {
    if (preferred) cell.row++;
    else if (cell.column === 0) cell.column++;
    else { cell.column = 0; cell.row++; }
  }
  return cell;
}

export function moveSection(sections: BrandSection[], id: string, target: Cell) {
  const source = sections.find(section => section.id === id);
  if (!source || sameCell(source, target)) return sections;
  return sections.map(section => {
    if (section === source) return { ...section, column: target.column, row: target.row };
    if (sameCell(section, target)) return { ...section, column: source.column, row: source.row };
    return section;
  });
}

// Each occupied track follows its largest frame. Empty tracks keep their
// nominal size, including on sparse sheets and at negative grid indices.
function gridAxis(sizes: Map<number, number>, nominal: number) {
  const step = nominal + gap;
  const tracks = [...sizes].sort(([a], [b]) => a - b);
  let offset = 0;
  const starts = new Map<number, number>();
  for (const [index, size] of tracks) {
    starts.set(index, index * step + offset);
    offset += size - nominal;
  }
  function position(index: number) {
    const known = starts.get(index);
    if (known !== undefined) return known;
    let start = index * step;
    for (const [previous, size] of tracks) {
      if (previous >= index) break;
      start += size - nominal;
    }
    return start;
  }
  function snap(point: number) {
    let extra = 0;
    for (const [index, size] of tracks) {
      const start = starts.get(index)!;
      if (point < start) break;
      if (point < start + size + gap) return index + (point - start >= (size + gap) / 2 ? 1 : 0);
      extra += size - nominal;
    }
    return Math.round((point - extra) / step);
  }
  return { position, snap };
}

export function sectionGrid(sections: BrandSection[], heights: Map<string, number>) {
  const columns = new Map<number, number>(), rows = new Map<number, number>();
  for (const section of sections) {
    columns.set(section.column, Math.max(columns.get(section.column) ?? 0, frameWidth(section)));
    rows.set(section.row, Math.max(rows.get(section.row) ?? 0, section.height ?? heights.get(section.id) ?? emptyHeight));
  }
  const x = gridAxis(columns, sectionWidth), y = gridAxis(rows, emptyHeight);
  return {
    position: (cell: Cell) => ({ x: x.position(cell.column), y: y.position(cell.row) }),
    snap: (left: number, top: number): Cell => ({ column: x.snap(left), row: y.snap(top) }),
  };
}
