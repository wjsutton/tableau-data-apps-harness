// The appHash (queries.ts) of a packaged app, so a .twbx can be matched to the Gate report of the app/ it was made from.
import { hashFiles } from './queries.ts';
import { zipEntries } from './zip.ts';

export function twbxHash(file: Buffer): string {
  const files = [...zipEntries(file)].flatMap(([name, read]): [string, Buffer][] => {
    const inside = name.match(/^Packages\/[^/]+\/content\/(.*[^/])$/)?.[1];
    return inside ? [[inside, read()]] : [];
  });
  if (!files.length) throw new Error('it holds no Packages/<id>/content/');
  return hashFiles(files);
}
