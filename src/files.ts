import { open } from 'node:fs/promises';
import { isAbsolute } from 'node:path';

/** Where the tools get a PDF or a UBL file from. */
export interface FileSource {
  /** What a tool call names it with: a `path` on this computer or a `url`. */
  from: 'path' | 'url';
  /** Throws a `FileError` for what the person who asks can solve. */
  read(location: string, maxBytes: number): Promise<Uint8Array>;
}

/** Why a file cannot be used, in words for the person who asks. */
export class FileError extends Error {
  static {
    this.prototype.name = 'FileError';
  }
}

export const tooLarge = (maxBytes: number) =>
  new FileError(`The file is larger than ${maxBytes / 1024 / 1024} MB.`);

/**
 * The files on this computer. Only a PDF or an XML file: a text that a model
 * reads can ask it for any other file, such as one with a password.
 */
export const localFiles: FileSource = {
  from: 'path',
  async read(path, maxBytes) {
    if (!isAbsolute(path)) {
      throw new FileError('Give the absolute path of the file.');
    }
    if (!/\.(pdf|xml)$/i.test(path)) {
      throw new FileError('Only a .pdf or .xml file can be sent.');
    }
    const file = await open(path).catch((error: NodeJS.ErrnoException) => {
      throw new FileError(`The file cannot be opened: ${error.code}.`);
    });
    try {
      const { size } = await file.stat();
      if (size > maxBytes) throw tooLarge(maxBytes);
      return await file.readFile();
    } finally {
      await file.close();
    }
  },
};
