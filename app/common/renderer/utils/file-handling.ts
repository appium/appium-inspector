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
  | {fileName: string; content?: undefined; error: string};

export async function readTextFromUploadedFiles(fileList: File[]): Promise<UploadedFileText[]> {
  const fileReaderPromise = fileList.map((file) => {
    const reader = new FileReader();
    return new Promise<UploadedFileText>((resolve) => {
      reader.onload = () =>
        resolve({
          fileName: file.name,
          content: reader.result as string,
        });
      reader.onerror = () => {
        resolve({
          fileName: file.name,
          error: reader.error?.message ?? 'unknown error',
        });
      };
      reader.readAsText(file);
    });
  });
  return await Promise.all(fileReaderPromise);
}
