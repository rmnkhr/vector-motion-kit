import React, { useState, useCallback, useEffect } from 'react';
import { parseAvdXml } from '../parser/avdParser';
import { parseShapeShifterJson } from '../parser/shapeshifterParser';
import { exportAvdXml } from '../export/avdExporter';
import { avdToShapeShifterJson } from '../reverse/avdToShapeshifter';

export default function ReversePage() {
    const [isDragging, setIsDragging] = useState(false);
    const [stagedFiles, setStagedFiles] = useState<File[]>([]);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const addFiles = useCallback((files: FileList | File[]) => {
        const newFiles = Array.from(files).filter(
            f => f.name.toLowerCase().endsWith('.xml') || f.name.toLowerCase().endsWith('.json') || f.name.toLowerCase().endsWith('.shapeshifter')
        );
        
        if (newFiles.length === 0) {
            setErrorMsg('Please drop valid .xml or .shapeshifter files.');
            return;
        }
        
        setStagedFiles(prev => {
            const existingNames = new Set(prev.map(f => f.name));
            const uniqueNew = newFiles.filter(f => !existingNames.has(f.name));
            return [...prev, ...uniqueNew];
        });
        setErrorMsg(null);
    }, []);

    const removeFile = useCallback((nameToRemove: string) => {
        setStagedFiles(prev => prev.filter(f => f.name !== nameToRemove));
    }, []);

    useEffect(() => {
        const handleWindowDragOver = (e: DragEvent) => {
            e.preventDefault();
            setIsDragging(true);
        };
        const handleWindowDragLeave = (e: DragEvent) => {
            e.preventDefault();
            if (!e.relatedTarget || (e.relatedTarget as Element).nodeName === 'HTML') {
                setIsDragging(false);
            }
        };
        const handleWindowDrop = (e: DragEvent) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                addFiles(e.dataTransfer.files);
            }
        };

        window.addEventListener('dragover', handleWindowDragOver);
        window.addEventListener('dragleave', handleWindowDragLeave);
        window.addEventListener('drop', handleWindowDrop);

        return () => {
            window.removeEventListener('dragover', handleWindowDragOver);
            window.removeEventListener('dragleave', handleWindowDragLeave);
            window.removeEventListener('drop', handleWindowDrop);
        };
    }, [addFiles]);

    const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            addFiles(e.target.files);
        }
    }, [addFiles]);

    const handleReverse = useCallback(async () => {
        for (const file of stagedFiles) {
            try {
                const text = await file.text();
                const content = text.trim();
                let outputBlob: Blob;
                let exportName: string;

                if (content.startsWith('{')) {
                    const avd = parseShapeShifterJson(content);
                    const xmlStr = exportAvdXml(avd, new Map(), { sizeDp: 24, tintColor: '#000000' });
                    outputBlob = new Blob([xmlStr], { type: 'text/xml' });
                    exportName = file.name.replace(/\.[^/.]+$/, '') + '_reversed.xml';
                } else {
                    const avd = parseAvdXml(content);
                    const shapeshifterJson = avdToShapeShifterJson(avd);
                    outputBlob = new Blob([shapeshifterJson], { type: 'application/json' });
                    exportName = file.name.replace(/\.[^/.]+$/, '') + '.shapeshifter';
                }

                const url = URL.createObjectURL(outputBlob);
                const a = document.createElement('a');
                a.href = url;
                a.download = exportName;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                // Small delay to ensure browser handles multiple downloads smoothly
                await new Promise(r => setTimeout(r, 100));
            } catch (err: any) {
                console.error(`Failed to flip ${file.name}:`, err);
                setErrorMsg(`Failed to convert ${file.name}: ${err.message}`);
            }
        }
    }, [stagedFiles]);

    return (
        <div className="reverse-page">
            {isDragging && (
                <div className="full-page-overlay">
                    <div className="overlay-content">
                        <span className="material-symbols-rounded overlay-icon">upload_file</span>
                        <h2>Drop your file here</h2>
                    </div>
                </div>
            )}
            
            <div className="reverse-container">
                {stagedFiles.length === 0 ? (
                    <div className="drop-zone empty-state">
                        <div className="drop-content">
                            <span className="material-symbols-rounded drop-icon">swap_horiz</span>
                            <h2 className="drop-title">Reverse Converter</h2>
                            <p className="drop-subtitle">Drag and drop AVD (.xml) or ShapeShifter (.shapeshifter) files here</p>
                            <div className="drop-or">or</div>
                            <label className="browse-btn">
                                Browse Files
                                <input type="file" multiple accept=".xml,.shapeshifter,.json" onChange={handleFileInput} style={{ display: 'none' }} />
                            </label>
                            {errorMsg && (
                                <div className="drop-error">
                                    <span className="material-symbols-rounded">error</span>
                                    {errorMsg}
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="staged-area">
                        <div className="staged-header">
                            <h2>Staged Files ({stagedFiles.length})</h2>
                            <label className="browse-btn small">
                                Add more
                                <input type="file" multiple accept=".xml,.shapeshifter,.json" onChange={handleFileInput} style={{ display: 'none' }} />
                            </label>
                        </div>
                        
                        <div className="staged-files-list">
                            {stagedFiles.map(file => (
                                <div key={file.name} className="staged-file-item">
                                    <span className="material-symbols-rounded file-icon">
                                        {file.name.endsWith('.xml') ? 'code' : 'data_object'}
                                    </span>
                                    <span className="file-name">{file.name}</span>
                                    <button className="remove-btn" onClick={() => removeFile(file.name)}>
                                        <span className="material-symbols-rounded">close</span>
                                    </button>
                                </div>
                            ))}
                        </div>

                        {errorMsg && (
                            <div className="drop-error">
                                <span className="material-symbols-rounded">error</span>
                                {errorMsg}
                            </div>
                        )}

                        <div className="staged-actions">
                            <button className="btn-reverse" onClick={handleReverse}>
                                <span className="material-symbols-rounded">swap_horiz</span>
                                Reverse {stagedFiles.length} file{stagedFiles.length !== 1 ? 's' : ''}
                            </button>
                            <button className="btn-clear" onClick={() => setStagedFiles([])}>
                                Clear all
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
