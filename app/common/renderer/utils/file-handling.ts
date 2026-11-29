export function downloadFile(href: string, filename: string): void {
  let element = document.createElement('a');
  element.setAttribute('href', href);
  element.setAttribute('download', filename);
  element.style.display = 'none';

  document.body.appendChild(element);
  element.click();

  document.body.removeChild(element);
}

export type UploadedFileText =
  | {fileName: string; content: string; error?: undefined}
  | {fileName: string; content?: undefined; error?: string};

export async function readTextFromUploadedFiles(fileList: File[]): Promise<UploadedFileText[]> {
  const fileReaderPromise = fileList.map((file) => {
    const reader = new FileReader();
    return new Promise<UploadedFileText>((resolve) => {
      reader.onload = () =>
        resolve({
          fileName: file.name,
          content: reader.result as string,
        });
      reader.onerror = (error) => {
        resolve({
          fileName: file.name,
          // TODO(ts): ProgressEvent has no `message`, so this is always undefined (should be `reader.error?.message`)
          error: (error as unknown as Error).message,
        });
      };
      reader.readAsText(file);
    });
  });
  return await Promise.all(fileReaderPromise);
}
