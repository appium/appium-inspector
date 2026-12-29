import {IconFileImport} from '@tabler/icons-react';
import {Button, Upload} from 'antd';
import {useRef} from 'react';
import type {ReactNode} from 'react';

interface FileUploaderProps {
  multiple?: boolean;
  /** Called once with all the selected files */
  onUpload: (files: File[]) => void;
  /** Accepted file extensions */
  type: string;
  title: ReactNode;
}

const FileUploader = (props: FileUploaderProps) => {
  const {multiple, onUpload, type, title} = props;

  const fileCounterRef = useRef(1);

  // If multiple files are uploaded at once, this function is called once for every file.
  // In order to upload everything only once, use a counter to track invocation count.
  const beforeUpload = (_file: File, list: File[]) => {
    if (fileCounterRef.current >= list.length) {
      onUpload(list);
      fileCounterRef.current = 1;
    } else {
      fileCounterRef.current += 1;
    }
    return false;
  };

  return (
    <Upload type="select" accept={type} multiple={!!multiple} beforeUpload={beforeUpload} showUploadList={false}>
      <Button icon={<IconFileImport size={16} />}>{title}</Button>
    </Upload>
  );
};

export default FileUploader;
