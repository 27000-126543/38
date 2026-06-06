import { useState, useRef, useCallback } from 'react';
import { Upload, FileText, X, Check, AlertCircle, FileImage, File, FolderUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface UploadedFile {
  id: string;
  file: File;
  name: string;
  size: number;
  status: 'uploading' | 'success' | 'error';
  progress?: number;
  errorMessage?: string;
}

interface FileUploadProps {
  accept?: string;
  multiple?: boolean;
  maxSize?: number;
  maxFiles?: number;
  files?: UploadedFile[];
  onChange?: (files: UploadedFile[]) => void;
  onFilesSelected?: (files: File[]) => void;
  className?: string;
  disabled?: boolean;
  hint?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFileIcon(file: File) {
  const type = file.type;
  if (type.startsWith('image/')) return FileImage;
  if (type.includes('pdf') || type.includes('word') || type.includes('document') || type.includes('text')) return FileText;
  return File;
}

export default function FileUpload({
  accept,
  multiple = true,
  maxSize = 10 * 1024 * 1024,
  maxFiles = 10,
  files: externalFiles,
  onChange,
  onFilesSelected,
  className,
  disabled = false,
  hint = '支持拖拽或点击上传，单文件最大 10MB',
}: FileUploadProps) {
  const [internalFiles, setInternalFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const files = externalFiles ?? internalFiles;
  const setFiles = onChange ?? setInternalFiles;

  const validateAndAddFiles = useCallback(
    (fileList: FileList | File[]) => {
      const newFiles = Array.from(fileList);
      const validFiles: File[] = [];

      for (const file of newFiles) {
        if (file.size > maxSize) {
          const errorFile: UploadedFile = {
            id: `${Date.now()}-${Math.random()}`,
            file,
            name: file.name,
            size: file.size,
            status: 'error',
            errorMessage: `文件超过 ${formatFileSize(maxSize)} 限制`,
          };
          setFiles([...files, errorFile]);
          continue;
        }
        validFiles.push(file);
      }

      if (validFiles.length > 0) {
        const uploaded: UploadedFile[] = validFiles.map((file) => ({
          id: `${Date.now()}-${Math.random()}`,
          file,
          name: file.name,
          size: file.size,
          status: 'success',
        }));
        setFiles([...files, ...uploaded]);
        onFilesSelected?.(validFiles);
      }
    },
    [files, maxSize, onFilesSelected, setFiles]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndAddFiles(e.dataTransfer.files);
    }
  };

  const handleClick = () => {
    if (!disabled) inputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndAddFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleRemove = (id: string) => {
    setFiles(files.filter((f) => f.id !== id));
  };

  const currentCount = files.filter((f) => f.status !== 'error').length;
  const isLimitReached = maxFiles && currentCount >= maxFiles;

  return (
    <div className={cn('w-full', className)}>
      <div
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'relative border-2 border-dashed rounded-md px-6 py-8 text-center transition-all duration-200 cursor-pointer select-none',
          disabled && 'opacity-50 cursor-not-allowed',
          isDragging
            ? 'border-gold-400 bg-gold-50/50 scale-[1.01]'
            : 'border-heritage-200 bg-parchment-50 hover:border-heritage-300 hover:bg-heritage-50/30'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileChange}
          disabled={disabled || isLimitReached}
          className="hidden"
        />

        <div
          className={cn(
            'mx-auto w-14 h-14 rounded-full flex items-center justify-center mb-3 transition-colors',
            isDragging ? 'bg-gold-100' : 'bg-heritage-50'
          )}
        >
          {isDragging ? (
            <FolderUp className="w-7 h-7 text-gold-500" strokeWidth={1.6} />
          ) : (
            <Upload className="w-7 h-7 text-heritage-400" strokeWidth={1.6} />
          )}
        </div>

        <p className="font-song text-heritage-700 text-base mb-1">
          {isDragging ? '释放文件以上传' : '将文件拖拽到此处'}
        </p>
        <p className="font-hei text-heritage-400 text-sm">
          或 <span className="text-gold-500 underline decoration-dotted">点击选择文件</span>
        </p>
        <p className="font-hei text-heritage-300 text-xs mt-2">{hint}</p>

        {maxFiles && (
          <p className="font-hei text-xs mt-2">
            <span className={cn(isLimitReached ? 'text-seal-red' : 'text-heritage-400')}>
              {currentCount}
            </span>
            <span className="text-heritage-300"> / {maxFiles} 个文件</span>
          </p>
        )}
      </div>

      {files.length > 0 && (
        <div className="mt-3 space-y-2">
          {files.map((item) => {
            const Icon = getFileIcon(item.file);
            return (
              <div
                key={item.id}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md border transition-all',
                  item.status === 'error'
                    ? 'bg-red-50/50 border-seal-red/30'
                    : item.status === 'uploading'
                    ? 'bg-parchment-50 border-gold-200/50'
                    : 'bg-parchment-50 border-heritage-100'
                )}
              >
                <div
                  className={cn(
                    'w-9 h-9 rounded-sm flex items-center justify-center shrink-0',
                    item.status === 'error' ? 'bg-red-100' : 'bg-heritage-50'
                  )}
                >
                  <Icon
                    className={cn(
                      'w-5 h-5',
                      item.status === 'error' ? 'text-seal-red' : 'text-heritage-500'
                    )}
                    strokeWidth={1.6}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <p
                    className={cn(
                      'font-hei text-sm truncate',
                      item.status === 'error' ? 'text-seal-red' : 'text-heritage-700'
                    )}
                  >
                    {item.name}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-hei text-xs text-heritage-400">
                      {formatFileSize(item.size)}
                    </span>
                    {item.status === 'error' && (
                      <span className="font-hei text-xs text-seal-red flex items-center gap-0.5">
                        <AlertCircle className="w-3 h-3" strokeWidth={2} />
                        {item.errorMessage}
                      </span>
                    )}
                    {item.status === 'success' && (
                      <span className="font-hei text-xs text-seal-green flex items-center gap-0.5">
                        <Check className="w-3 h-3" strokeWidth={2.5} />
                        上传成功
                      </span>
                    )}
                  </div>
                  {item.status === 'uploading' && item.progress !== undefined && (
                    <div className="mt-1.5 h-1 w-full bg-heritage-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gold-gradient rounded-full transition-all duration-300"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  disabled={disabled}
                  className="shrink-0 p-1.5 rounded-sm text-heritage-400 hover:text-seal-red hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
