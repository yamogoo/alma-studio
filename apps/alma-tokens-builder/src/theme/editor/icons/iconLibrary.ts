import { iconFullNames, iconStyles, iconWeights, type AlmaIconFullName, type AlmaIconName } from 'alma-icons/metadata';
import { iconColumns } from './iconColumns';

const available = new Set<string>(iconFullNames);

function variantsFor(name: AlmaIconName) {
  return iconStyles.flatMap(style => iconWeights.map(weight => {
    // v3.16.0 exports just this weight under a different spelling.
    const source = name === 'mediaPlay' && style === 'outline' && weight === '400' ? 'mdeiaPlay' : name;
    const key = `${source}_${style}_${weight}`;
    return available.has(key) ? key as AlmaIconFullName : null;
  }));
}

export const columns = iconColumns.map(column => column.map(group => {
  if (typeof group === 'number') return group;
  return {
    title: group.title,
    rows: group.names.filter(name => name !== 'mdeiaPlay').map(name => ({ name, variants: variantsFor(name) })),
  };
}));
export const sections = columns.flat().filter(section => typeof section !== 'number');
export type IconSection = typeof sections[number];
