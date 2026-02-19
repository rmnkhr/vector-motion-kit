import { useRef, useState, useCallback } from 'react';

interface FileUploaderProps {
    onFileLoaded: (content: string, fileName: string, fileType: 'xml' | 'json') => void;
}

export default function FileUploader({ onFileLoaded }: FileUploaderProps) {
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFile = useCallback((file: File) => {
        const ext = file.name.split('.').pop()?.toLowerCase();
        const fileType: 'xml' | 'json' = ext === 'json' ? 'json' : 'xml';

        const reader = new FileReader();
        reader.onload = (e) => {
            const content = e.target?.result as string;
            if (content) {
                onFileLoaded(content, file.name, fileType);
            }
        };
        reader.readAsText(file);
    }, [onFileLoaded]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    }, [handleFile]);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback(() => {
        setIsDragging(false);
    }, []);

    const handleClick = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) handleFile(file);
    }, [handleFile]);

    return (
        <div
            className={`file-uploader ${isDragging ? 'dragging' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={handleClick}
        >
            <input
                ref={fileInputRef}
                type="file"
                accept=".xml,.json"
                onChange={handleInputChange}
                style={{ display: 'none' }}
            />
            <div className="upload-content">
                <div className="upload-icon">
                    {isDragging ? '📂' : '📁'}
                </div>
                <p className="upload-title">
                    {isDragging ? 'Drop file here' : 'Drop AVD XML or ShapeShifter JSON'}
                </p>
                <p className="upload-subtitle">or click to browse</p>
            </div>
        </div>
    );
}
